import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { edgeFunctionErrorMessage } from "@/lib/edgeFunctionInvoke";
import { saveStartToken, savedStartToken } from "./startToken";

const BUSY_TEXT =
  "נפתחו מכאן הרבה שיחות בזמן קצר. נסו שוב בעוד שעה, או כתבו לנו בצ'אט באתר.";
const FULL_TEXT =
  "היום נפתחו כבר הרבה שיחות היכרות. נסו שוב מחר, או כתבו לנו בצ'אט באתר.";
const ERROR_TEXT = "משהו השתבש. נסו לרענן את הדף בעוד רגע.";

/**
 * Public onboarding start page (/onboarding, David 24.12): opens a new onboarding chat in the
 * site's org for this visitor and moves to it. A reload reuses the link this browser opened.
 */
export default function OnboardingStart() {
  const [token, setToken] = useState<string | null>(() =>
    savedStartToken(window.localStorage),
  );
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (token) {
      return;
    }
    let cancelled = false;
    void (async () => {
      const { data, error } = await supabase.functions.invoke<{
        token?: string;
      }>("onboarding-start", { body: {} });
      if (data?.token) {
        // Saved even if the visitor left meanwhile: the link counts against his limit.
        saveStartToken(window.localStorage, data.token);
      }
      if (cancelled) {
        return;
      }
      if (error || !data?.token) {
        const reason = error
          ? await edgeFunctionErrorMessage(error, "failed")
          : "no_token";
        console.warn("[onboarding-start] no link", reason);
        setFailure(
          reason === "ip_limit"
            ? BUSY_TEXT
            : reason === "daily_limit"
              ? FULL_TEXT
              : ERROR_TEXT,
        );
        return;
      }
      setToken(data.token);
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (token) {
    return <Navigate to={`/onboarding/${token}`} replace />;
  }
  return (
    <div
      dir="rtl"
      className="flex min-h-screen items-center justify-center p-6 text-center"
    >
      {failure ? (
        <p className="text-muted-foreground">{failure}</p>
      ) : (
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      )}
    </div>
  );
}
