import { ArrowUp, Loader2, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CopyChat } from "./useCopyChat";
import type { SelectedCopy } from "./useSelectedCopy";
import { Textarea } from "@/components/ui/textarea";

/** Prompt box that sends a request to Carmen; the clip opens the brief settings. */
export function CopyComposer({
  view,
  chat,
  onOpenSettings,
}: {
  view: SelectedCopy;
  chat: CopyChat;
  onOpenSettings: () => void;
}) {
  return (
    <div className="border-t bg-background px-5 py-3">
      <form
        className="mx-auto flex w-[95%] items-end gap-2 rounded-2xl border bg-background p-2 shadow-sm"
        onSubmit={(event) => {
          event.preventDefault();
          void chat.sendPrompt();
        }}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9 shrink-0 text-muted-foreground"
          onClick={onOpenSettings}
          title="בריף, קבצים והקלטות"
        >
          <Paperclip className="h-4 w-4" />
        </Button>
        <Textarea
          value={chat.composer}
          onChange={(event) => chat.setComposer(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void chat.sendPrompt();
            }
          }}
          placeholder={
            view.concepts.length === 0
              ? "תארו את הכיוון — כרמן תייצר קונספטים ויזואליים"
              : view.copyVariations.length === 0
                ? "לחצו צור קופי על קונספט, או בקשו עוד קונספטים"
                : "מה לשנות בקופי?"
          }
          className="min-h-[44px] max-h-36 flex-1 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0"
          rows={1}
        />
        <Button
          type="submit"
          size="icon"
          className="h-9 w-9 shrink-0 rounded-xl"
          disabled={chat.sending || !chat.composer.trim()}
        >
          {chat.sending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowUp className="h-4 w-4" />
          )}
        </Button>
      </form>
      <p
        className="mx-auto mt-1.5 w-[95%] px-1 text-right text-[10px] text-muted-foreground [unicode-bidi:plaintext]"
        dir="rtl"
      >
        כרמן · סקין קופירייטר · שיחה נפרדת מהצ׳ט הראשי וממשימות הרקע
      </p>
    </div>
  );
}
