import type { ChannelAttachment } from "./types.ts";

export function attachmentBlock(
  attachments: Array<ChannelAttachment> | undefined,
): string {
  if (!attachments?.length) {
    return "";
  }
  const lines = attachments.map((a) => {
    const label = a.type === "image" ? "image" : "file";
    return `- ${label}: ${a.name} → ${a.url}`;
  });
  return `\n\nAttached files (${attachments.length}):\n${lines.join("\n")}\n`;
}
