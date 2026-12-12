import { copyToClipboard } from "@/lib/copyToClipboard";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { PulledLead } from "./types";

/** One pulled lead at a time, with arrows; a click on a {{field}} copies it. */
export function PulledLeadViewer({
  leads,
  index,
  onIndexChange,
}: {
  leads: Array<PulledLead>;
  index: number;
  onIndexChange: (index: number) => void;
}) {
  const fields = leads[index]?.fields;
  return (
    <div className="rounded-md border bg-background p-2 space-y-1">
      <div className="flex items-center justify-between mb-1.5">
        <p className="text-xs font-medium text-muted-foreground">
          ליד {index + 1} מתוך {leads.length}
        </p>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0"
            disabled={index <= 0}
            onClick={() => onIndexChange(index - 1)}
          >
            ←
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0"
            disabled={index >= leads.length - 1}
            onClick={() => onIndexChange(index + 1)}
          >
            →
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {leads[index]?.name} · {leads[index]?.date}
      </p>
      <ScrollArea className="max-h-40">
        <div className="space-y-1">
          {fields &&
            Object.entries(fields).map(([key, value]) => (
              <div
                key={key}
                className="flex items-center justify-between gap-2 text-xs px-1 py-0.5 rounded hover:bg-muted/50"
              >
                <button
                  type="button"
                  className="font-mono text-[11px] text-primary hover:underline cursor-pointer"
                  onClick={() => {
                    void copyToClipboard(`{{${key}}}`, "הועתק!", `{{${key}}}`);
                  }}
                >
                  {`{{${key}}}`}
                </button>
                <span
                  className="text-muted-foreground truncate max-w-[160px] text-right"
                  title={value}
                >
                  {value}
                </span>
              </div>
            ))}
        </div>
      </ScrollArea>
    </div>
  );
}
