/** WhatsApp stays readable below about this length; longer text is split. */
export const MAX_WHATSAPP_SEGMENT_CHARS = 3_500;

/** Avoid runaway multi-segment sends on a single reply; the rest is cut with a marker. */
export const MAX_WHATSAPP_SEGMENTS = 12;
