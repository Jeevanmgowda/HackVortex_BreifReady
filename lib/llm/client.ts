import { GoogleGenAI, type ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { Item as ItemSchema, type Field, type Item } from "../schema";
import { buildPrompt } from "./prompt";

export type BuildPromptFn = (
  text: string,
  checklist: Field[],
) => { system: string; user: string };

// Production calls ran past 15 s while writing the JSON; a retry after a timeout only doubles the wait.
const LLM_TIMEOUT_MS = 25_000;
const MAX_ATTEMPTS = 2; // 1 initial try + 1 automatic retry
const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

const ItemArraySchema = z.array(ItemSchema);

/**
 * Extracts a JSON array string from raw LLM text (handles optional markdown code fences).
 */
function parseItemsJson(rawText: string): Item[] {
  const trimmed = rawText.trim();
  const fenceMatch = /```(?:json)?\s*([\s\S]*?)\s*```/i.exec(trimmed);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  const parsedJson: unknown = JSON.parse(candidate);
  const itemsCandidate = Array.isArray(parsedJson)
    ? parsedJson
    : parsedJson &&
        typeof parsedJson === "object" &&
        "items" in parsedJson &&
        Array.isArray((parsedJson as { items: unknown }).items)
      ? (parsedJson as { items: unknown[] }).items
      : null;

  if (!itemsCandidate) {
    throw new Error("LLM response JSON is neither an array nor { items: [] }");
  }

  return ItemArraySchema.parse(itemsCandidate);
}

/**
 * Calls the Gemini API with a strict 15-second timeout and 1 automatic retry.
 * Validates the parsed JSON against `Item` from `lib/schema.ts`.
 * Never logs raw or redacted client text.
 */
export async function extractWithLLM(
  redactedText: string,
  checklist: Field[],
  buildPromptFn?: BuildPromptFn,
): Promise<Item[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const promptBuilder = buildPromptFn ?? buildPrompt;
  const { system, user } = promptBuilder(redactedText, checklist);
  const client = new GoogleGenAI({ apiKey });

  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);
    const started = Date.now();

    try {
      const response = await client.models.generateContent({
        model: DEFAULT_MODEL,
        contents: user,
        config: {
          systemInstruction: system,
          responseMimeType: "application/json",
          temperature: 0,
          // Default thinking on newer Flash models blew past the 15 s timeout in production.
          thinkingConfig: { thinkingLevel: "MINIMAL" as ThinkingLevel },
          abortSignal: controller.signal,
        },
      });

      if (!response.text) {
        throw new Error("Gemini response contained no text");
      }

      const items = parseItemsJson(response.text);
      // Timing only, never request text.
      console.info("Gemini extraction ok", { model: DEFAULT_MODEL, ms: Date.now() - started });
      return items;
    } catch (err) {
      lastError = controller.signal.aborted
        ? new Error(`Gemini timed out after ${Date.now() - started} ms (model ${DEFAULT_MODEL})`)
        : err;
      if (controller.signal.aborted || attempt === MAX_ATTEMPTS) {
        break;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("LLM extraction failed");
}
