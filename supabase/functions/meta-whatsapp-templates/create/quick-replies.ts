// Optional QUICK_REPLY buttons (e.g. the lead opt-in warm template).
import type { Invalid } from "./template-rules.ts";

type QuickReplyRow = { text?: unknown; payload?: unknown };

/** The BUTTONS component (null without buttons), or why it is invalid. */
export function quickRepliesComponent(
  rows: unknown,
): Record<string, unknown> | null | Invalid {
  const quickReplies = Array.isArray(rows)
    ? rows
        .map((row: QuickReplyRow | null) => ({
          text: String(row?.text ?? "").trim(),
          payload: row?.payload ? String(row.payload).trim() : undefined,
        }))
        .filter((row) => row.text.length > 0)
    : [];
  if (quickReplies.length > 3) {
    return { invalid: "max_3_quick_reply_buttons" };
  }
  if (quickReplies.some((row) => row.text.length > 25)) {
    return { invalid: "quick_reply_text_max_25_chars" };
  }
  if (!quickReplies.length) {
    return null;
  }
  return {
    type: "BUTTONS",
    buttons: quickReplies.map((row) => ({
      type: "QUICK_REPLY",
      text: row.text,
    })),
  };
}
