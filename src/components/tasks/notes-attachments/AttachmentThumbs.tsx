import { X, FileText, Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatSize, type TaskAttachment } from "./attachmentFiles";

/** The attached files: image previews once signed, else an icon card; each opens or is removed. */
export function AttachmentThumbs(props: {
  attachments: Array<TaskAttachment>;
  signed: Record<string, string>;
  large: boolean;
  onOpen: (a: TaskAttachment) => void;
  onRemove: (i: number) => void;
}) {
  const { signed, large } = props;
  const iconClass = cn(large ? "h-8 w-8" : "h-6 w-6", "text-muted-foreground");
  return (
    <div className={cn("flex flex-wrap gap-2", large && "gap-3")}>
      {props.attachments.map((a, i) => {
        const isImg = a.type?.startsWith("image/");
        return (
          <div
            key={`${a.path}-${i}`}
            className="group relative rounded-lg border bg-card overflow-hidden"
          >
            {isImg && signed[a.path] ? (
              <button
                type="button"
                onClick={() => props.onOpen(a)}
                className="block"
              >
                <img
                  src={signed[a.path]}
                  alt={a.name}
                  className={cn(
                    "object-cover",
                    large ? "h-36 w-36" : "h-20 w-20",
                  )}
                />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => props.onOpen(a)}
                className={cn(
                  "flex flex-col items-start justify-center px-2 py-2 text-xs gap-1 text-right",
                  large
                    ? "min-h-[9rem] w-[10.5rem]"
                    : "min-h-[5rem] w-[8.5rem]",
                )}
              >
                {isImg ? (
                  <ImageIcon className={iconClass} />
                ) : (
                  <FileText className={iconClass} />
                )}
                <span className="truncate w-full font-medium">{a.name}</span>
                {a.size ? (
                  <span className="text-[10px] text-muted-foreground">
                    {formatSize(a.size)}
                  </span>
                ) : null}
              </button>
            )}
            <button
              type="button"
              onClick={() => props.onRemove(i)}
              className="absolute top-0.5 left-0.5 bg-card/90 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition"
              aria-label="הסר קובץ"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
