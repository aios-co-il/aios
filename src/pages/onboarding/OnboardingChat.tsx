import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useOnboardingChat, type OnboardingState } from "./useOnboardingChat";
import { useVoiceAnswer } from "./useVoiceAnswer";
import { VoiceButton } from "./VoiceButton";

const LILO = "/brand/minime-packs/lilo/marketing_manager.webp";

const STATE_TEXT: Partial<Record<OnboardingState, string>> = {
  not_found: "הקישור לא נמצא. בקשו מהצוות קישור חדש.",
  expired: "תוקף הקישור פג. בקשו מהצוות קישור חדש.",
  error: "משהו השתבש. נסו לרענן את הדף בעוד רגע.",
};

/**
 * Public onboarding chat (a separate bot that only asks the questions) (/onboarding/:token): full screen, or bare inside an iframe
 * with ?embed=1. The owner answers the org's questions one at a time.
 */
export default function OnboardingChat() {
  const { token } = useParams<{ token: string }>();
  const [params] = useSearchParams();
  const embed = params.get("embed") === "1";
  const chat = useOnboardingChat(token);
  const [draft, setDraft] = useState("");
  const voice = useVoiceAnswer(token, (text) =>
    setDraft((current) =>
      current.trim() ? `${current.trim()} ${text}` : text,
    ),
  );
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat.messages.length, chat.sending]);

  function submit() {
    const text = draft;
    setDraft("");
    void chat.send(text);
  }

  const notice = STATE_TEXT[chat.state];
  return (
    <div
      dir="rtl"
      className={cn(
        "flex flex-col bg-background text-foreground",
        embed ? "h-full min-h-[480px]" : "h-[100dvh]",
      )}
    >
      <header className="flex items-center gap-3 border-b px-4 py-3">
        <img
          src={LILO}
          alt=""
          className="h-10 w-10 rounded-full object-cover"
        />
        <div className="flex-1">
          <div className="font-semibold">אונבורדינג</div>
          <div className="text-xs text-muted-foreground">
            שיחת היכרות לפני שמתחילים
          </div>
        </div>
        {chat.progress && (
          <div className="w-28 text-xs text-muted-foreground">
            {chat.progress.answered}/{chat.progress.total}
            <div className="mt-1 h-1.5 rounded bg-muted">
              <div
                className="h-1.5 rounded bg-primary transition-all"
                style={{
                  width: `${(100 * chat.progress.answered) / Math.max(chat.progress.total, 1)}%`,
                }}
              />
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto flex max-w-2xl flex-col gap-3">
          {chat.state === "loading" && (
            <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-muted-foreground" />
          )}
          {notice && (
            <p className="mt-10 text-center text-muted-foreground">{notice}</p>
          )}
          {chat.messages.map((m, i) => (
            <div
              key={i}
              className={cn(
                "max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm leading-relaxed",
                m.role === "lilo"
                  ? "self-start bg-muted"
                  : "self-end bg-primary text-primary-foreground",
              )}
            >
              {m.content}
            </div>
          ))}
          {chat.sending && (
            <div className="self-start rounded-2xl bg-muted px-4 py-2 text-sm text-muted-foreground">
              כותבת…
            </div>
          )}
          <div ref={endRef} />
        </div>
      </main>

      {chat.state === "ready" && !chat.done && (
        <footer className="border-t px-4 py-3">
          <form
            className="mx-auto flex max-w-2xl items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <Textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  submit();
                }
              }}
              placeholder="כתבו כאן…"
              maxLength={2000}
              rows={2}
              className="min-h-[44px] flex-1 resize-none"
            />
            <VoiceButton voice={voice} />
            <Button
              type="submit"
              size="icon"
              disabled={chat.sending || !draft.trim()}
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
          {voice.state === "error" && (
            <p className="mx-auto mt-1 max-w-2xl text-xs text-destructive">
              ההקלטה לא תומללה. אפשר לנסות שוב או לכתוב.
            </p>
          )}
        </footer>
      )}
    </div>
  );
}
