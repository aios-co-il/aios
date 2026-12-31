import { CheckCircle2, Home, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { OnboardingClosing } from "./useOnboardingChat";

/**
 * The end of the onboarding chat (David, 23.12): a thank-you with what happens next, a way back
 * to the home page and, when the org set one, a person to call. Without the org's closing it
 * still thanks and links to aios.co.il.
 */
export function OnboardingDone({
  closing,
}: {
  closing: OnboardingClosing | null;
}) {
  const homeUrl = closing?.homeUrl ?? "https://aios.co.il";
  return (
    <section className="mx-auto mt-2 flex w-full max-w-2xl flex-col items-center gap-3 rounded-2xl border bg-card px-5 py-6 text-center">
      <CheckCircle2 className="h-10 w-10 text-primary" />
      <h2 className="text-lg font-semibold">סיימנו, תודה רבה!</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {closing?.text ??
          "התשובות עברו לצוות השיווק, שיבנה לך בריף ותוכנית ויחזור אליך."}
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Button asChild>
          <a href={homeUrl}>
            <Home className="h-4 w-4" />
            לעמוד הבית
          </a>
        </Button>
        {closing?.phone && (
          <Button asChild variant="outline">
            <a href={`tel:${closing.phone}`}>
              <Phone className="h-4 w-4" />
              לדבר עם נציג: <span dir="ltr">{closing.phone}</span>
            </a>
          </Button>
        )}
      </div>
    </section>
  );
}
