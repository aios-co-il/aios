/**
 * Splits long WhatsApp outbound bodies into grapheme-safe segments.
 */
import {
  formatWhatsAppOutbound,
  type WhatsAppOutboundLabel,
} from "./outbound-core.ts";

/** WhatsApp stays readable below about this length; longer text is split. */
export const MAX_WHATSAPP_SEGMENT_CHARS = 3_500;

/** Avoid runaway multi-segment sends on a single reply. */
export const MAX_WHATSAPP_SEGMENTS = 12;

const CONTINUATION_LABEL = "המשך";

type GraphemeSegmenter = {
  segment: (text: string) => Iterable<{ segment: string }>;
};

const graphemeSegmenter: GraphemeSegmenter | null =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new (
        Intl as typeof Intl & {
          Segmenter: new (
            locale: string,
            options: { granularity: "grapheme" },
          ) => GraphemeSegmenter;
        }
      ).Segmenter("he", { granularity: "grapheme" })
    : null;

function graphemeCount(text: string): number {
  if (!graphemeSegmenter) {
    return text.length;
  }
  return [...graphemeSegmenter.segment(text)].length;
}

/** Slice to at most `max` graphemes without splitting emoji sequences. */
export function sliceGraphemes(text: string, max: number): string {
  if (max <= 0 || !text) {
    return "";
  }
  if (!graphemeSegmenter || graphemeCount(text) <= max) {
    return text.length <= max ? text : text.slice(0, max);
  }
  let count = 0;
  let out = "";
  for (const part of graphemeSegmenter.segment(text)) {
    if (count >= max) {
      break;
    }
    out += part.segment;
    count++;
  }
  return out;
}

function insideCodeFence(text: string, index: number): boolean {
  const before = text.slice(0, index);
  const fences = before.match(/```/g);
  return fences !== null && fences.length % 2 === 1;
}

function pickBreakIndex(chunk: string): number {
  const head = sliceGraphemes(chunk, MAX_WHATSAPP_SEGMENT_CHARS);
  if (head.length >= chunk.length) {
    return chunk.length;
  }
  let breakAt = -1;
  for (const marker of ["\n\n", "\n", " "]) {
    const at = head.lastIndexOf(marker);
    if (at > 0 && !insideCodeFence(chunk, at)) {
      breakAt = at + (marker === " " ? 0 : marker.length);
      break;
    }
  }
  let cut = breakAt > 0 ? breakAt : head.length;
  if (insideCodeFence(chunk, cut)) {
    const close = chunk.indexOf("```", cut);
    if (close > 0) {
      cut = close + 3;
    } else {
      const open = chunk.lastIndexOf("```", cut);
      cut = open > 0 ? open : cut;
    }
  }
  return cut;
}

/** Splits long outbound text into WhatsApp-sized segments with Hebrew continuation labels. */
export function splitWhatsAppSegments(text: string): Array<string> {
  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }
  if (graphemeCount(trimmed) <= MAX_WHATSAPP_SEGMENT_CHARS) {
    return [trimmed];
  }

  const segments: Array<string> = [];
  let rest = trimmed;
  while (graphemeCount(rest) > MAX_WHATSAPP_SEGMENT_CHARS) {
    const cut = Math.max(1, pickBreakIndex(rest));
    const piece = rest.slice(0, cut).trim();
    if (piece) {
      segments.push(piece);
    }
    rest = rest.slice(cut).trimStart();
    if (segments.length >= MAX_WHATSAPP_SEGMENTS) {
      break;
    }
  }
  if (rest && segments.length < MAX_WHATSAPP_SEGMENTS) {
    segments.push(rest);
  } else if (rest && segments.length >= MAX_WHATSAPP_SEGMENTS) {
    const last = segments[segments.length - 1];
    segments[segments.length - 1] =
      `${last}\n…${sliceGraphemes(rest, 200)}`.trim();
  }

  const continuation: WhatsAppOutboundLabel = {
    displayName: CONTINUATION_LABEL,
    prefixLine: true,
  };
  for (let i = 1; i < segments.length; i++) {
    segments[i] = formatWhatsAppOutbound(segments[i], continuation);
  }
  return segments;
}
