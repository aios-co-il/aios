import type { RefObject } from "react";
import { Link2, Loader2, Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

export type Adding = "link" | "text" | null;

/** The panel's heading and its buttons: upload files, add a link, add a text brief. */
export function AssetsToolbar({
  clientName,
  input,
  busy,
  adding,
  onAdding,
  onUpload,
}: {
  clientName?: string | null;
  input: RefObject<HTMLInputElement>;
  busy: boolean;
  adding: Adding;
  onAdding: (next: Adding) => void;
  onUpload: (files: FileList | null) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-semibold">נכסים</h2>
        <p className="text-xs text-muted-foreground">
          כל מה שכרמן יכולה להשתמש בו בפרויקט: תמונות ורפרנסים, בריפים, קישורים
          {clientName ? `, ומה שיש אצל ${clientName}` : ""}.
        </p>
      </div>
      <input
        ref={input}
        type="file"
        multiple
        className="hidden"
        onChange={(event) => onUpload(event.target.files)}
      />
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-8 gap-1.5"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Upload className="h-3.5 w-3.5" />
        )}
        העלאת קבצים
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-8 gap-1.5"
        onClick={() => onAdding(adding === "link" ? null : "link")}
      >
        <Link2 className="h-3.5 w-3.5" />
        קישור
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-8 gap-1.5"
        onClick={() => onAdding(adding === "text" ? null : "text")}
      >
        <Plus className="h-3.5 w-3.5" />
        בריף בטקסט
      </Button>
    </div>
  );
}
