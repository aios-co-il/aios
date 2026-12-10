/** A chat message's files: images in a grid, other files as links. */
import { File as FileIcon } from "lucide-react";
import type { CommandCenterAttachment } from "@/lib/commandCenterAttachments";

export function AttachmentStrip({
  attachments,
}: {
  attachments: Array<CommandCenterAttachment>;
}) {
  if (!attachments.length) {
    return null;
  }
  return (
    <div className="mt-2 flex flex-col gap-2">
      {attachments.filter((a) => a.type === "image").length > 0 && (
        <div
          className={`grid gap-2 ${attachments.filter((a) => a.type === "image").length > 1 ? "grid-cols-2" : "grid-cols-1"}`}
        >
          {attachments
            .filter((a) => a.type === "image")
            .map((att, idx) => (
              <a
                key={`${att.url}-${idx}`}
                href={att.url}
                target="_blank"
                rel="noreferrer"
                className="block overflow-hidden rounded-md border border-[var(--cc-line)]"
              >
                <img
                  src={att.url}
                  alt={att.name}
                  className="max-h-48 w-full object-cover"
                  loading="lazy"
                />
              </a>
            ))}
        </div>
      )}
      {attachments
        .filter((a) => a.type !== "image")
        .map((att, idx) => (
          <a
            key={`${att.url}-file-${idx}`}
            href={att.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--cc-line)] bg-[rgba(var(--cc-deep-rgb),0.35)] px-2 py-1 text-xs text-[var(--cc-accent)] hover:underline"
          >
            <FileIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{att.name}</span>
          </a>
        ))}
    </div>
  );
}
