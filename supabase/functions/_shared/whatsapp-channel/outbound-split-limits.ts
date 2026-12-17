/** WhatsApp stays readable below about this length; longer text is split. */
export const MAX_WHATSAPP_SEGMENT_CHARS = 3_500;

/** Avoid runaway multi-segment sends on a single reply. */
export const MAX_WHATSAPP_SEGMENTS = 12;

/** Hard stop: more segments than this are truncated with an explicit marker. */
export const MAX_WHATSAPP_SEGMENTS_HARD = 24;
