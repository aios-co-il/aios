import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { message, type SeoItem } from "./seoItem";

/** How Carmen builds the plan: from one prompt, from the brief, or by improving the plan. */
export type SeoPlanMode = "autopilot" | "brief" | "fill";

/** The AI dialog's inputs and the run that asks marketing-seo-plan for a plan. */
export function useSeoPlanRun(item: SeoItem, onCompleted: () => Promise<void>) {
  const [mode, setMode] = useState<SeoPlanMode>("autopilot");
  const [prompt, setPrompt] = useState("");
  const [months, setMonths] = useState("3");
  const [running, setRunning] = useState(false);
  /** Ask marketing-seo-plan for the plan, then store the chosen horizon on the project. */
  async function run() {
    setRunning(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "marketing-seo-plan",
        {
          body: {
            item_id: item.id,
            prompt: prompt.trim(),
            mode,
            horizon_months: Number(months),
          },
        },
      );
      if (error) {
        throw error;
      }
      if (data?.error) {
        throw new Error(data.error);
      }
      await supabase
        .from("marketing_work_items")
        .update({
          payload: {
            ...(item.payload ?? {}),
            seo_horizon_months: Number(months),
          },
        })
        .eq("id", item.id);
      toast.success(
        `כרמן בנתה תוכנית מנתוני ${data.data_sources?.ahrefs_reports ?? 0} דוחות ו-${data.data_sources?.tracked_keywords ?? 0} ביטויים`,
      );
      await onCompleted();
    } catch (error: unknown) {
      toast.error(message(error, "בניית התוכנית נכשלה"));
    } finally {
      setRunning(false);
    }
  }
  return { mode, setMode, prompt, setPrompt, months, setMonths, running, run };
}
