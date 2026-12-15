import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMedia } from "./useSiteEditor";

/** Upload images and videos, and copy a file's name into a media field. */
export function MediaTab() {
  const { media, upload } = useMedia();
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState("");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-lg border p-3">
        <Input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
        <Input
          placeholder="תיאור התמונה (alt)"
          value={alt}
          onChange={(event) => setAlt(event.target.value)}
        />
        <Button
          disabled={!file || upload.isPending}
          onClick={() =>
            file &&
            upload.mutate({ file, alt }, { onSuccess: () => setFile(null) })
          }
        >
          {upload.isPending ? "מעלה…" : "העלאה"}
        </Button>
        <p className="text-xs text-muted-foreground">תמונות או mp4, עד 15MB.</p>
      </div>

      <ul className="grid grid-cols-2 gap-2">
        {(media.data ?? []).map((item) => (
          <li
            key={item.id}
            className="flex flex-col gap-1 rounded-md border p-2"
          >
            <span className="truncate text-xs" dir="ltr">
              {item.file}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void navigator.clipboard
                  .writeText(item.file)
                  .then(() =>
                    toast.success("השם הועתק. הדביקו אותו בשדה התמונה"),
                  )
                  .catch(() => toast.error("ההעתקה נכשלה"));
              }}
            >
              העתקת שם
            </Button>
          </li>
        ))}
      </ul>
      {media.data?.length === 0 && (
        <p className="text-sm text-muted-foreground">עדיין לא הועלו קבצים.</p>
      )}
    </div>
  );
}
