// The WhatsApp copy David gets of each send an agent made in his name.

const MAX_COPY_TEXT = 1200;

/** The copy's text: the agent, the recipient and the message. */
export function sentCopyMessage({
  caller,
  args,
}: {
  caller: string;
  args: Record<string, unknown>;
}): string {
  const text = String(args.message_text ?? "");
  const body =
    text.length > MAX_COPY_TEXT ? `${text.slice(0, MAX_COPY_TEXT)}…` : text;
  const files = Array.isArray(args.files) ? args.files.length : 0;
  return [
    `📤 ${caller} שלח בשמך ל${String(args.recipient_name ?? "")}:`,
    "",
    body,
    ...(files ? ["", `📎 קבצים: ${files}`] : []),
  ].join("\n");
}
