// Fallback: read tasks from the summary's "## משימות לביצוע" markdown table.
import type { SummaryExtras, SummaryTask } from "./extras-parse.ts";

const TASKS_HEADING = /##\s*משימות\s*לביצוע/i;
const EXEC_HEADING = /##\s*תקציר\s*מנהלים/i;

/** Tasks parsed from a markdown table under the tasks heading. */
export function parseTasksFromMarkdownTable(
  summary: string,
): Array<SummaryTask> {
  const section = sectionAfterHeading(summary, TASKS_HEADING);
  if (!section) {
    return [];
  }
  const lines = section.split("\n");
  const tasks: Array<SummaryTask> = [];
  for (const line of lines) {
    const row = line.trim();
    if (!row.startsWith("|") || isMarkdownTableSeparator(row)) {
      continue;
    }
    const cells = row
      .split("|")
      .map((c) => c.trim())
      .filter((c) => c.length > 0);
    if (cells.length < 1) {
      continue;
    }
    const title = cells[0];
    if (!title || title === "לא צוין" || title === "משימה") {
      continue;
    }
    const ownerRaw = cells[1]?.trim();
    const dueRaw = cells[2]?.trim();
    const owner =
      ownerRaw && ownerRaw !== "לא צוין" ? ownerRaw.slice(0, 120) : null;
    const due_text =
      dueRaw && dueRaw !== "לא צוין" ? dueRaw.slice(0, 120) : null;
    tasks.push({
      title: title.slice(0, 200),
      owner,
      due_date: null,
      due_text,
    });
  }
  return tasks;
}

/**
 * Builds extras from the saved summary when the model JSON step failed:
 * tasks from the table; short from the executive-summary section or a trim.
 */
export function buildExtrasFromSummaryMarkdown(
  summary: string,
): SummaryExtras | null {
  const tasks = parseTasksFromMarkdownTable(summary);
  const short = executiveShort(summary);
  if (!short && tasks.length === 0) {
    return null;
  }
  return {
    short: short || "• סיכום הפגישה נשמר במערכת",
    tasks,
  };
}

function executiveShort(summary: string): string {
  const section = sectionAfterHeading(summary, EXEC_HEADING);
  const body = (section || proseWithoutHeadings(summary)).trim();
  const clipped = body.slice(0, 900).trim();
  if (!clipped) {
    return "";
  }
  return clipped.includes("•") ? clipped : `• ${clipped}`;
}

function proseWithoutHeadings(summary: string): string {
  return summary
    .split("\n")
    .filter((line) => !/^\s*#{1,6}\s+/.test(line))
    .join("\n");
}

function isMarkdownTableSeparator(row: string): boolean {
  const cells = row
    .split("|")
    .map((c) => c.trim())
    .filter((c) => c.length > 0);
  if (cells.length === 0) {
    return false;
  }
  return cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function sectionAfterHeading(summary: string, heading: RegExp): string | null {
  const match = heading.exec(summary);
  if (!match || match.index === undefined) {
    return null;
  }
  const rest = summary.slice(match.index + match[0].length);
  const nextHeading = rest.search(/\n##\s+/);
  const section = nextHeading >= 0 ? rest.slice(0, nextHeading) : rest;
  return section.trim() || null;
}
