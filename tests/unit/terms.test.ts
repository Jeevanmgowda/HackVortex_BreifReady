import { afterEach, expect, it, vi } from "vitest";
import { MAX_TERMS, parseTerms, readTerms, saveTerms, termsBlock } from "@/lib/terms";

afterEach(() => vi.unstubAllGlobals());

it("cleans whatever is stored: strings only, trimmed, no repeats, capped", () => {
  expect(parseTerms(null)).toEqual([]);
  expect(parseTerms("not json")).toEqual([]);
  expect(parseTerms('{"a":1}')).toEqual([]);
  expect(parseTerms(JSON.stringify([" 2 revision rounds ", 3, "", "2 revision rounds", "x".repeat(300)]))).toEqual(["2 revision rounds", "x".repeat(200)]);
  expect(parseTerms(JSON.stringify(Array.from({ length: 30 }, (_, i) => `t${i}`)))).toHaveLength(MAX_TERMS);
});

it("saves and reads back through localStorage, and survives storage errors", () => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
  expect(saveTerms(["Hosting not included", "Hosting not included"])).toEqual(["Hosting not included"]);
  expect(readTerms()).toEqual(["Hosting not included"]);
  vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
  expect(readTerms()).toEqual([]);
  expect(saveTerms(["a"])).toEqual(["a"]);
});

it("formats the block that goes into the message", () => {
  expect(termsBlock([])).toBe("");
  expect(termsBlock(["2 revision rounds included", "50% upfront"])).toBe("From my side:\n- 2 revision rounds included\n- 50% upfront");
});
