/**
 * Splits long WhatsApp outbound bodies into grapheme-safe segments.
 */
import {
  formatWhatsAppOutbound,
  type WhatsAppOutboundLabel,
} from "./outbound-core.ts";
import { graphemeCount } from "./outbound-graphemes.ts";
import {
  parseLeadingRouteLabel,
  prefixGraphemes,
  splitBodyToChunks,
  truncateRawChunks,
} from "./outbound-split-chunks.ts";
import {
  MAX_WHATSAPP_SEGMENT_CHARS,
  MAX_WHATSAPP_SEGMENTS,
  MAX_WHATSAPP_SEGMENTS_HARD,
} from "./outbound-split-limits.ts";

export {
  MAX_WHATSAPP_SEGMENT_CHARS,
  MAX_WHATSAPP_SEGMENTS,
  MAX_WHATSAPP_SEGMENTS_HARD,
} from "./outbound-split-limits.ts";
export { sliceGraphemes } from "./outbound-graphemes.ts";

const CONTINUATION_LABEL = "המשך";
const TRUNCATION_SUFFIX =
  "\n\n(…) התשובה קוצרה — יש עוד מידע שלא נשלח בגלל מגבלת אורך.";

function applySegmentLabels(
  chunks: Array<string>,
  firstLabel: string | null,
): Array<string> {
  if (chunks.length === 0) {
    return [];
  }
  const continuation: WhatsAppOutboundLabel = {
    displayName: CONTINUATION_LABEL,
    prefixLine: true,
  };
  const out: Array<string> = [];
  for (let i = 0; i < chunks.length; i++) {
    if (i === 0 && firstLabel) {
      out.push(
        formatWhatsAppOutbound(chunks[i], {
          displayName: firstLabel,
          prefixLine: true,
        }),
      );
    } else if (i === 0) {
      out.push(formatWhatsAppOutbound(chunks[i], null));
    } else {
      out.push(formatWhatsAppOutbound(chunks[i], continuation));
    }
  }
  return out;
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

  const { firstLabel, body } = parseLeadingRouteLabel(trimmed);
  const firstPrefix = firstLabel
    ? prefixGraphemes({ displayName: firstLabel, prefixLine: true })
    : 0;

  let rawChunks = splitBodyToChunks(body, firstPrefix);
  rawChunks = truncateRawChunks(rawChunks, MAX_WHATSAPP_SEGMENTS);

  const segments = applySegmentLabels(rawChunks, firstLabel);

  if (segments.length > 0 && rawChunks.length >= MAX_WHATSAPP_SEGMENTS_HARD) {
    const lastIdx = segments.length - 1;
    segments[lastIdx] = `${segments[lastIdx]}${TRUNCATION_SUFFIX}`.trim();
  }

  return segments;
}
