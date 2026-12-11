import { Loader2, MessageSquare, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/** Carmen's SEO/GEO chat beside the studio. */
export function SeoGeoChatAside({
  chatLog,
  chatInput,
  setChatInput,
  chatBusy,
  sendChat,
}: {
  chatLog: Array<{ role: "user" | "assistant"; text: string }>;
  chatInput: string;
  setChatInput: (value: string) => void;
  chatBusy: boolean;
  sendChat: () => Promise<void>;
}) {
  return (
    <aside className="flex max-h-[min(420px,50dvh)] min-h-0 flex-col border-t bg-card/80 lg:max-h-none lg:border-r lg:border-t-0">
      <div className="border-b p-3">
        <div className="flex items-center gap-2 text-sm font-bold">
          <MessageSquare className="h-4 w-4 text-emerald-600" />
          כרמן SEO/GEO
        </div>
        <p className="text-[10px] text-muted-foreground">
          אישור, גאנט, מחקר, שכתוב — כמו ידני
        </p>
      </div>
      <ScrollArea className="flex-1 p-3">
        <div className="space-y-2">
          {chatLog.map((line, i) => (
            <div
              key={i}
              className={cn(
                "rounded-lg p-2 text-xs",
                line.role === "user"
                  ? "bg-muted ml-4"
                  : "bg-emerald-50 dark:bg-emerald-950/30 mr-4",
              )}
            >
              {line.text}
            </div>
          ))}
        </div>
      </ScrollArea>
      <div className="border-t p-3">
        <Textarea
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          placeholder="לדוגמה: סנכרן ביטויים ממעקב, אשרי הכל, הכנס לגאנט..."
          className="min-h-20 text-sm"
        />
        <Button
          className="mt-2 w-full gap-2 bg-emerald-600"
          disabled={chatBusy}
          onClick={sendChat}
        >
          {chatBusy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          שלח
        </Button>
      </div>
    </aside>
  );
}
