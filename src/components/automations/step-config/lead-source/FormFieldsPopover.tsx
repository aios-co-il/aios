import { ChevronDown, ClipboardCopy, Copy } from "lucide-react";
import { copyToClipboard } from "@/lib/copyToClipboard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { FacebookFormField } from "../../facebookFormTypes";

/** The form's questions as {{fb_key}} variables; a click copies one. */
export function FormFieldsPopover({
  fields,
}: {
  fields: Array<FacebookFormField>;
}) {
  return (
    <div className="pt-2 border-t border-border/50">
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2">
              <ClipboardCopy className="h-3.5 w-3.5 text-muted-foreground" />
              <span>שדות הטופס למיפוי</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                {fields.length}
              </Badge>
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-0" align="start" dir="rtl">
          <div className="px-3 py-2 border-b border-border bg-muted/50">
            <p className="text-xs font-medium text-muted-foreground">
              לחץ על שדה כדי להעתיק
            </p>
          </div>
          <ScrollArea className="max-h-48">
            <div className="p-1">
              {fields.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-md text-xs hover:bg-accent transition-colors group"
                  onClick={() => {
                    void copyToClipboard(
                      `{{fb_${f.key}}}`,
                      "הועתק!",
                      `{{fb_${f.key}}}`,
                    );
                  }}
                >
                  <code className="font-mono text-[11px] text-foreground">{`{{fb_${f.key}}}`}</code>
                  <Copy className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
              ))}
            </div>
          </ScrollArea>
        </PopoverContent>
      </Popover>
    </div>
  );
}
