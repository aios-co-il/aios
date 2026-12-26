import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface OnboardingMessage {
  role: "visitor" | "lilo";
  content: string;
}

export interface OnboardingProgress {
  answered: number;
  total: number;
}

/** The finish screen the org set: a thank-you, its home page and a phone, which may be empty. */
export interface OnboardingClosing {
  text: string;
  homeUrl: string;
  phone: string;
}

type ChatResponse = {
  messages?: Array<OnboardingMessage>;
  reply?: string;
  done?: boolean;
  closing?: OnboardingClosing;
  progress?: OnboardingProgress;
  error?: string;
};

/** Why the chat cannot open: a wrong link, an expired one, or a failure. */
export type OnboardingState =
  "loading" | "ready" | "not_found" | "expired" | "error";

const ERROR_REPLY = "משהו השתבש אצלי. נסה לשלוח שוב בעוד רגע.";

/** Calls the public onboarding-chat function; the token is the only key. */
async function call(body: { token: string; message?: string }) {
  const { data, error } = await supabase.functions.invoke<ChatResponse>(
    "onboarding-chat",
    { body },
  );
  if (!error) {
    return { status: 200, data: data ?? {} };
  }
  const context = (error as { context?: Response }).context;
  const parsed = (await context
    ?.json()
    .catch(() => null)) as ChatResponse | null;
  return { status: context?.status ?? 500, data: parsed ?? {} };
}

/** The conversation behind /onboarding/:token: loads it once, then sends one message at a time. */
export function useOnboardingChat(token: string | undefined) {
  const [state, setState] = useState<OnboardingState>("loading");
  const [messages, setMessages] = useState<Array<OnboardingMessage>>([]);
  const [progress, setProgress] = useState<OnboardingProgress | null>(null);
  const [done, setDone] = useState(false);
  const [closing, setClosing] = useState<OnboardingClosing | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!token) {
      setState("not_found");
      return;
    }
    void call({ token }).then(({ status, data }) => {
      if (status === 404 || status === 410) {
        setState(status === 404 ? "not_found" : "expired");
        return;
      }
      if (status !== 200) {
        setState("error");
        return;
      }
      setMessages(data.messages ?? []);
      setProgress(data.progress ?? null);
      setDone(!!data.done);
      setClosing(data.closing ?? null);
      setState("ready");
    });
  }, [token]);

  const send = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!token || !message || sending) {
        return;
      }
      setSending(true);
      setMessages((list) => [...list, { role: "visitor", content: message }]);
      try {
        const { data } = await call({ token, message });
        const reply = data.reply ?? ERROR_REPLY;
        setMessages((list) => [...list, { role: "lilo", content: reply }]);
        if (data.progress) {
          setProgress(data.progress);
        }
        if (data.done) {
          setDone(true);
          setClosing(data.closing ?? null);
        }
      } finally {
        setSending(false);
      }
    },
    [token, sending],
  );

  return { state, messages, progress, done, closing, sending, send };
}
