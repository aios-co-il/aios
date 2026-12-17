/**
 * Splits long WhatsApp outbound bodies into grapheme-safe segments. Callers format the text
 * first; segments keep their chunk verbatim behind the reply's label or "המשך:".
 */
import { graphemeCount } from "./outbound-graphemes.ts";
import {
  CONTINUATION_LABEL,
  labelLineGraphemes,
  parseLeadingRouteLabel,
  splitBodyToChunks,
  TRUNCATION_MARKER,
} from "./outbound-split-chunks.ts";
import {
  MAX_WHATSAPP_SEGMENT_CHARS,
  MAX_WHATSAPP_SEGMENTS,
} from "./outbound-split-limits.ts";

export {
  MAX_WHATSAPP_SEGMENT_CHARS,
  MAX_WHATSAPP_SEGMENTS,
} from "./outbound-split-limits.ts";
export { sliceGraphemes } from "./outbound-graphemes.ts";

/** Splits long outbound text into WhatsApp-sized segments with Hebrew continuation labels. */
export function splitWhatsAppSegments(text: string): Array<string> {
  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }
  if (graphemeCount(trimmed) <= MAX_WHATSAPP_SEGMENT_CHARS) {
    return [trimmed];
  }

  const { labelLine, body } = parseLeadingRouteLabel(trimmed);
  const { chunks, droppedGraphemes } = splitBodyToChunks(
    body,
    labelLineGraphemes(labelLine),
    MAX_WHATSAPP_SEGMENTS,
  );
  const segments = chunks.map((chunk, index) =>
    labelSegment(chunk, index === 0 ? labelLine : `${CONTINUATION_LABEL}:`),
  );

  if (droppedGraphemes > 0 && segments.length > 0) {
    console.warn("[whatsapp] outbound reply truncated", {
      segments: segments.length,
      droppedGraphemes,
    });
    segments[segments.length - 1] += TRUNCATION_MARKER;
  }
  return segments;
}

/** The chunk behind its label line; an unlabelled first chunk is sent as is. */
function labelSegment(chunk: string, labelLine: string | null): string {
  return labelLine ? `${labelLine}\n${chunk}` : chunk;
}
