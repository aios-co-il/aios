import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { invokeEdgeFunction } from "@/lib/edgeFunctionInvoke";
import {
  runSeoProjectIntake,
  SEO_INTAKE_MANUAL_QUESTIONS,
} from "@/lib/seoGeoClientIntake";
import { createSeoWorkItem } from "./createSeoWorkItem";
import { message } from "./intakeMessage";
import type { useIntakeForm } from "./useIntakeForm";

/**
 * Check the form, create the project, run the intake (and the plan for a manual or prior brief),
 * and delete the project again when a step fails.
 */
export function useIntakeSubmit(
  form: ReturnType<typeof useIntakeForm>,
  tenantId: string,
  onCreated: (id: string) => void | Promise<void>,
) {
  const {
    clientId,
    title,
    setTitle,
    path,
    manualAnswers,
    selectedBriefId,
    websiteOverride,
    preview,
    carmenPrompt,
    setSaving,
  } = form;
  return submit;

  async function submit() {
    if (!clientId) {
      toast.error("בחר לקוח לפני פתיחת פרויקט SEO");
      return;
    }
    if (!title.trim()) {
      toast.error("הזן שם לתוכנית");
      return;
    }
    if (
      path === "manual" &&
      SEO_INTAKE_MANUAL_QUESTIONS.some(
        (_, i) => !manualAnswers[`q${i + 1}`]?.trim(),
      )
    ) {
      toast.error("ענה על כל חמש השאלות");
      return;
    }
    if (path === "pick_brief" && !selectedBriefId) {
      toast.error("בחר בריף קיים");
      return;
    }
    if (path === "carmen" && !websiteOverride.trim() && !preview?.website) {
      toast.error("הזן קישור לאתר — כרמן תבנה מהאתר ומהמערכת");
      return;
    }

    setSaving(true);
    let workItemId: string | null = null;
    try {
      workItemId = await createSeoWorkItem(clientId, title, tenantId);
      const mode =
        path === "pick_brief"
          ? "existing_brief"
          : path === "manual"
            ? "manual_five"
            : "carmen_full";
      const intake = await runSeoProjectIntake({
        work_item_id: workItemId,
        mode,
        website_override: websiteOverride.trim() || undefined,
        manual_answers: path === "manual" ? manualAnswers : undefined,
        selected_brief_id:
          path === "pick_brief" ? (selectedBriefId ?? undefined) : undefined,
        run_research: mode === "carmen_full",
        user_prompt: path === "carmen" ? carmenPrompt.trim() : "",
      });

      const planError = (intake as { plan_error?: string }).plan_error;
      if (planError) {
        toast.warning(`הבריף נשמר, אבל בניית התוכנית נכשלה: ${planError}`);
      }

      if (path === "manual" || path === "pick_brief") {
        await invokeEdgeFunction("marketing-seo-plan", {
          item_id: workItemId,
          mode: "brief",
          prompt:
            path === "manual"
              ? "מחקר ביטויים ומתחרים מהתשובות הידניות"
              : "המשך מהבריף הקיים",
          horizon_months: 3,
        });
      }

      toast.success(
        path === "carmen" && !planError
          ? "כרמן בנתה בריף ומחקר מהנתונים המחוברים"
          : "הפרויקט נפתח",
      );
      setTitle("");
      await onCreated(workItemId);
    } catch (error: unknown) {
      if (workItemId) {
        await supabase
          .from("marketing_work_items")
          .delete()
          .eq("id", workItemId);
      }
      const msg = message(error, "פתיחת הפרויקט נכשלה");
      toast.error(
        msg.includes("Failed to send") || msg.includes("404")
          ? `${msg} — ייתכן ש-marketing-seo-intake עדיין לא נפרס בסטייג'ינג`
          : msg,
      );
    } finally {
      setSaving(false);
    }
  }
}
