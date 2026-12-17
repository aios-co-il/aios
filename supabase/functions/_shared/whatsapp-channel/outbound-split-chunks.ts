/**
 * Cuts an outbound body into chunks that fit a WhatsApp segment once its label line is added:
 * the first chunk leaves room for the reply's own label, the others for "המשך:", and the last
 * allowed chunk for the truncation marker.
 */
import { graphemeCount, pickBreakIndex } from "./outbound-graphemes.ts";
import { MAX_WHATSAPP_SEGMENT_CHARS } from "./outbound-split-limits.ts";

/** The label of every segment after the first. */
export const CONTINUATION_LABEL = "המשך";

/** Ends the last segment when the reply had more than the segments can carry. */
export const TRUNCATION_MARKER =
  "\n\n(…) התשובה קוצרה — יש עוד מידע שלא נשלח בגלל מגבלת אורך.";

const MIN_TAIL_GRAPHEMES = 180;

const FENCE = "```";

/** Room each chunk keeps for a code fence closed at its end ("\n```"). */
const FENCE_CLOSE_GRAPHEMES = FENCE.length + 1;

/** The chunks, and how many graphemes did not fit in them (0 when nothing was cut). */
export type BodyChunks = { chunks: Array<string>; droppedGraphemes: number };

/** The reply's label line ("לילו:") and the body after it; no label when the text has none. */
export function parseLeadingRouteLabel(text: string): {
  labelLine: string | null;
  body: string;
} {
  const trimmed = text.trim();
  const newline = trimmed.indexOf("\n");
  const head = newline > 0 ? trimmed.slice(0, newline).trimEnd() : "";
  if (!head.endsWith(":") || !head.slice(0, -1).trim()) {
    return { labelLine: null, body: trimmed };
  }
  return { labelLine: head, body: trimmed.slice(newline + 1) };
}

/** Graphemes a segment spends on its label line and the newline after it. */
export function labelLineGraphemes(labelLine: string | null): number {
  return labelLine ? graphemeCount(labelLine) + 1 : 0;
}

/** Graphemes left for the body in a segment whose label takes [overhead]. */
function bodyBudget(overhead: number): number {
  return Math.max(80, MAX_WHATSAPP_SEGMENT_CHARS - overhead);
}

function insideOpenFence(text: string): boolean {
  const fences = text.match(/```/g);
  return fences !== null && fences.length % 2 === 1;
}

/**
 * Splits [body] into at most [maxSegments] chunks. The first chunk leaves [firstPrefix]
 * graphemes for the reply's label; when the body does not fit, the last chunk leaves room for
 * TRUNCATION_MARKER and the graphemes left over are reported in droppedGraphemes.
 */
export function splitBodyToChunks(
  body: string,
  firstPrefix: number,
  maxSegments: number,
): BodyChunks {
  const continuationPrefix = labelLineGraphemes(`${CONTINUATION_LABEL}:`);
  const markerGraphemes = graphemeCount(TRUNCATION_MARKER);
  const chunks: Array<string> = [];
  let rest = body.trim();

  while (rest.length > 0) {
    const budget = bodyBudget(
      chunks.length === 0 ? firstPrefix : continuationPrefix,
    );
    if (graphemeCount(rest) <= budget) {
      chunks.push(rest);
      break;
    }
    const lastAllowed = chunks.length === maxSegments - 1;
    const room =
      budget - FENCE_CLOSE_GRAPHEMES - (lastAllowed ? markerGraphemes : 0);
    const cut = Math.max(1, pickBreakIndex(rest, room));
    let piece = rest.slice(0, cut).trim();
    let nextRest = rest.slice(cut).trimStart();

    if (lastAllowed) {
      chunks.push(insideOpenFence(piece) ? `${piece}\n${FENCE}` : piece);
      return { chunks, droppedGraphemes: graphemeCount(nextRest) };
    }
    if (insideOpenFence(piece)) {
      piece = `${piece}\n${FENCE}`;
      nextRest = `${FENCE}\n${nextRest}`;
    }
    if (piece) {
      chunks.push(piece);
    }
    rest = nextRest;
  }

  rebalanceTailChunks(chunks, firstPrefix, continuationPrefix);
  return { chunks, droppedGraphemes: 0 };
}

/**
 * Folds a short last chunk into the one before it when both fit that chunk's budget: the
 * first chunk's when it is the first, the continuation budget otherwise.
 */
function rebalanceTailChunks(
  chunks: Array<string>,
  firstPrefix: number,
  continuationPrefix: number,
): void {
  if (chunks.length < 2) {
    return;
  }
  const last = chunks[chunks.length - 1];
  if (graphemeCount(last) >= MIN_TAIL_GRAPHEMES) {
    return;
  }
  const prevIndex = chunks.length - 2;
  const combined = joinChunks(chunks[prevIndex], last);
  const budget = bodyBudget(prevIndex === 0 ? firstPrefix : continuationPrefix);
  if (graphemeCount(combined) <= budget) {
    chunks[prevIndex] = combined;
    chunks.pop();
  }
}

/** Joins two chunks, dropping the fence the split closed and reopened between them. */
function joinChunks(prev: string, next: string): string {
  const closed = `\n${FENCE}`;
  const reopened = `${FENCE}\n`;
  if (prev.endsWith(closed) && next.startsWith(reopened)) {
    return `${prev.slice(0, -closed.length)}\n${next.slice(reopened.length)}`;
  }
  return `${prev}\n${next}`;
}
