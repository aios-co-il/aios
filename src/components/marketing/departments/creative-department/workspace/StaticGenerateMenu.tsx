import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, Loader2, WandSparkles } from "lucide-react";

/** The static studio's "create variations" menu: all copy (or concepts) at once, or one variation. */
export function StaticGenerateMenu({
  disabled,
  busy,
  fromConcepts,
  onGenerateAll,
  onGenerateOne,
}: {
  disabled: boolean;
  busy: boolean;
  fromConcepts: boolean;
  onGenerateAll: (styleMode: "same" | "mixed", liveTextLayers: boolean) => void;
  onGenerateOne: (liveTextLayers: boolean) => void;
}) {
  return (
    <DropdownMenu dir="rtl">
      <DropdownMenuTrigger asChild>
        <Button
          size="sm"
          className="gap-1.5 bg-gradient-to-r from-pink-600 to-violet-600 text-white"
          disabled={disabled}
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <WandSparkles className="h-3.5 w-3.5" />
          )}
          צור וריאציות
          <ChevronDown className="h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[17rem]">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          {fromConcepts ? "לכל הקונספטים" : "לכל הקופי"}
        </DropdownMenuLabel>
        <DropdownMenuItem onClick={() => onGenerateAll("same", false)}>
          עם טקסט על התמונה
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onGenerateAll("same", true)}>
          טקסט כשכבות עריכות
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onGenerateAll("mixed", false)}>
          מבנה שונה לכל אחד · עם טקסט
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onGenerateAll("mixed", true)}>
          מבנה שונה לכל אחד · שכבות
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          וריאציה אחת
        </DropdownMenuLabel>
        <DropdownMenuItem onClick={() => onGenerateOne(false)}>
          עם טקסט על התמונה
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onGenerateOne(true)}>
          טקסט כשכבות עריכות
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
