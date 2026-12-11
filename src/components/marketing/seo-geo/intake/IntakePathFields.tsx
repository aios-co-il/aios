import { Sparkles, WandSparkles } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SEO_INTAKE_MANUAL_QUESTIONS } from "@/lib/seoGeoClientIntake";
import { PathButton } from "./PathButton";
import type { useIntakeForm } from "./useIntakeForm";

/** The Carmen and manual path buttons, and the fields of the chosen path. */
export function IntakePathFields({
  form,
}: {
  form: ReturnType<typeof useIntakeForm>;
}) {
  const {
    path,
    setPath,
    carmenPrompt,
    setCarmenPrompt,
    manualAnswers,
    setManualAnswers,
  } = form;
  return (
    <>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <PathButton
          active={path === "carmen"}
          title="קרמן תעשי הכל"
          subtitle="אתר + חיבורים, דוחות, תקשורת — בריף ומחקר"
          icon={WandSparkles}
          onClick={() => setPath("carmen")}
        />
        <PathButton
          active={path === "manual"}
          title="בריף ידני"
          subtitle="חמש שאלות — ואז מחקר ביטויים"
          icon={Sparkles}
          onClick={() => setPath("manual")}
        />
      </div>

      {path === "carmen" && (
        <div>
          <Label>הנחיה לכרמן (אופציונלי)</Label>
          <Textarea
            className="mt-1 min-h-24"
            value={carmenPrompt}
            onChange={(e) => setCarmenPrompt(e.target.value)}
            placeholder="לינק או דגשים — כרמן תסרוק את האתר ותמשוך CRM: דוחות, וואטסאפ (Green API + בוט כרמן), פגישות"
          />
        </div>
      )}

      {path === "manual" && (
        <div className="space-y-3">
          {SEO_INTAKE_MANUAL_QUESTIONS.map((q, i) => (
            <div key={q}>
              <Label className="text-xs">{q}</Label>
              <Textarea
                className="mt-1 min-h-16"
                value={manualAnswers[`q${i + 1}`] ?? ""}
                onChange={(e) =>
                  setManualAnswers((prev) => ({
                    ...prev,
                    [`q${i + 1}`]: e.target.value,
                  }))
                }
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
