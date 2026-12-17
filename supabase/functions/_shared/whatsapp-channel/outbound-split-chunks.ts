import type { WhatsAppOutboundLabel } from "./outbound-core.ts";
import {
  graphemeCount,
  pickBreakIndex,
  sliceGraphemes,
} from "./outbound-graphemes.ts";
import {
  MAX_WHATSAPP_SEGMENT_CHARS,
  MAX_WHATSAPP_SEGMENTS_HARD,
} from "./outbound-split-limits.ts";

const CONTINUATION_LABEL = "המשך";
const MIN_TAIL_GRAPHEMES = 180;

function insideOpenFence(text: string): boolean {
  const fences = text.match(/```/g);
  return fences !== null && fences.length % 2 === 1;
}

type ParsedLead = { firstLabel: string | null; body: string };

export function parseLeadingRouteLabel(text: string): ParsedLead {
  const trimmed = text.trim();
  const newline = trimmed.indexOf("\n");
  if (newline <= 0) {
    return { firstLabel: null, body: trimmed };
  }
  const head = trimmed.slice(0, newline);
  if (!head.endsWith(":")) {
    return { firstLabel: null, body: trimmed };
  }
  const label = head.slice(0, -1).trim();
  if (!label) {
    return { firstLabel: null, body: trimmed };
  }
  return { firstLabel: label, body: trimmed.slice(newline + 1) };
}

export function prefixGraphemes(label: WhatsAppOutboundLabel | null): number {
  if (!label?.displayName?.trim() || label.prefixLine === false) {
    return 0;
  }
  return graphemeCount(`${label.displayName.trim()}:\n`);
}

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
  const prev = chunks[chunks.length - 2];
  const combined = `${prev}\n${last}`;
  const budget = Math.max(80, MAX_WHATSAPP_SEGMENT_CHARS - continuationPrefix);
  if (graphemeCount(combined) <= budget) {
    chunks[chunks.length - 2] = combined;
    chunks.pop();
  }
  void firstPrefix;
}

export function splitBodyToChunks(
  body: string,
  firstPrefix: number,
): Array<string> {
  const continuationPrefix = prefixGraphemes({
    displayName: CONTINUATION_LABEL,
    prefixLine: true,
  });
  const chunks: Array<string> = [];
  let rest = body.trim();
  let segmentIndex = 0;

  while (rest.length > 0 && chunks.length < MAX_WHATSAPP_SEGMENTS_HARD) {
    const overhead = segmentIndex === 0 ? firstPrefix : continuationPrefix;
    const budget = Math.max(80, MAX_WHATSAPP_SEGMENT_CHARS - overhead);
    if (graphemeCount(rest) <= budget) {
      chunks.push(rest);
      break;
    }
    const cut = Math.max(1, pickBreakIndex(rest, budget));
    let piece = rest.slice(0, cut).trim();
    let nextRest = rest.slice(cut).trimStart();

    const tailFence = piece.length > 0 && !piece.endsWith("```");
    if (tailFence && insideOpenFence(piece)) {
      piece = `${piece}\n\`\`\``;
      if (!nextRest.startsWith("```")) {
        nextRest = `\`\`\`\n${nextRest}`;
      }
    }

    if (piece) {
      chunks.push(piece);
    }
    rest = nextRest;
    segmentIndex++;
  }

  rebalanceTailChunks(chunks, firstPrefix, continuationPrefix);
  return chunks;
}

export function truncateRawChunks(
  chunks: Array<string>,
  maxSegments: number,
): Array<string> {
  if (chunks.length <= maxSegments) {
    return chunks;
  }
  const kept = chunks.slice(0, maxSegments);
  const dropped = chunks.slice(maxSegments).join("\n");
  const last = kept[kept.length - 1];
  kept[kept.length - 1] = `${last}\n…${sliceGraphemes(dropped, 120)}`.trim();
  return kept;
}
