import { COPY } from "@/lib/copy";
import type { Brief, ChecklistRow, Question } from "@/lib/schema";

const IMPACT_DISPLAY: Record<Question["impact"], string> = {
  scope: "Scope",
  cost: "Cost",
  timeline: "Timeline",
};

function getExportClarityLine(score: number): string {
  if (score >= 80) return `${score}/100 - Ready to quote`;
  if (score >= 40) return `${score}/100 - Needs a few answers`;
  return `${score}/100 - Not ready to quote`;
}

/**
 * Plain-text brief formatted for clean pasting into Gmail, WhatsApp Web, and Notion.
 */
export function formatBriefForClipboard(
  brief: Brief,
  clarityScore: number,
): string {
  const lines: string[] = [
    brief.title,
    `Clarity: ${getExportClarityLine(clarityScore)}`,
    "",
    "Confirmed:",
  ];

  if (brief.confirmed.length === 0) {
    lines.push("- None yet");
  } else {
    for (const entry of brief.confirmed) {
      lines.push(`- ${entry.title}: "${entry.quote}"`);
    }
  }

  lines.push("", "To be confirmed:");
  if (brief.toBeConfirmed.length === 0) {
    lines.push("- Nothing pending");
  } else {
    for (const entry of brief.toBeConfirmed) {
      const detail = entry.quote ? `"${entry.quote}" (${entry.reason})` : COPY.result.missingValue;
      lines.push(`- ${entry.title}: ${detail}`);
    }
  }

  return lines.join("\n");
}

/**
 * Ranked client follow-up questions in exact displayed order.
 */
export function formatQuestionsForClipboard(questions: Question[]): string {
  const limited = questions.slice(0, COPY.questions.maxCount);
  if (limited.length === 0) {
    return "No follow-up questions needed — all checklist items are confirmed.";
  }

  const lines: string[] = [COPY.questions.introLine, ""];
  limited.forEach((q, idx) => {
    lines.push(`${idx + 1}. ${q.question} [${IMPACT_DISPLAY[q.impact]}]`);
  });

  return lines.join("\n");
}

/**
 * Plain-text deliverables checklist reflecting user's current tick state.
 */
export function formatChecklistForClipboard(
  checklist: ChecklistRow[],
  checkedFields: Record<string, boolean>,
): string {
  const confirmed = checklist.filter((row) => row.status === "confirmed");
  const tbc = checklist.filter((row) => row.status !== "confirmed");

  const lines: string[] = ["Deliverables checklist", "", "Confirmed deliverables:"];
  if (confirmed.length === 0) {
    lines.push("- [ ] None confirmed yet");
  } else {
    for (const row of confirmed) {
      const mark = checkedFields[row.field] ? "x" : " ";
      lines.push(`- [${mark}] ${row.title}: "${row.value}"`);
    }
  }

  lines.push("", "To be confirmed:");
  if (tbc.length === 0) {
    lines.push("- None");
  } else {
    for (const row of tbc) {
      const valueText =
        row.status === "unclear" && row.value !== COPY.result.missingValue
          ? `"${row.value}" (unclear)`
          : COPY.result.missingValue;
      lines.push(`- [ ] ${row.title}: ${valueText}`);
    }
  }

  return lines.join("\n");
}

/**
 * Exact Markdown export format specified in 04_Shrikrishna_Hegde_Frontend.pdf (Page 4).
 */
export function formatMarkdownExport(params: {
  brief: Brief;
  clarityScore: number;
  questions: Question[];
}): string {
  const { brief, clarityScore, questions } = params;
  const lines: string[] = [
    `# ${brief.title}`,
    `**Clarity:** ${getExportClarityLine(clarityScore)}`,
    "## Confirmed",
  ];

  if (brief.confirmed.length === 0) {
    lines.push("- None yet");
  } else {
    for (const entry of brief.confirmed) {
      lines.push(`- ${entry.title}: _("${entry.quote}")_`);
    }
  }

  lines.push("## To be confirmed");
  if (brief.toBeConfirmed.length === 0) {
    lines.push("- None");
  } else {
    lines.push(`- ${brief.toBeConfirmed.map((e) => e.title).join(", ")}`);
  }

  lines.push("## Questions for the client");
  const limited = questions.slice(0, COPY.questions.maxCount);
  if (limited.length === 0) {
    lines.push("1. None — all checklist items are confirmed.");
  } else {
    limited.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q.question} [${IMPACT_DISPLAY[q.impact]}]`);
    });
  }

  return lines.join("\n");
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }

  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function downloadMarkdownFile(
  markdown: string,
  filename = "briefready-brief.md",
): void {
  if (typeof document === "undefined") return;
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
