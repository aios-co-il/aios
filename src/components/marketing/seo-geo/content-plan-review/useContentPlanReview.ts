import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { ContentPlanItem, SeoPayload } from "../seoPayload";

/** Inputs of the content-plan review: the work item and its stored payload. */
export interface ContentPlanReviewInput {
  workItemId: string;
  payload: SeoPayload | null;
  onUpdated: () => void;
  onApproved?: () => void;
}

/** Editable items, Carmen feedback and the save, approve and revise actions. */
export function useContentPlanReview({
  workItemId,
  payload,
  onUpdated,
  onApproved,
}: ContentPlanReviewInput) {
  const plan = payload?.seo_plan;
  const [items, setItems] = useState<Array<ContentPlanItem>>([]);
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [revising, setRevising] = useState(false);

  useEffect(() => {
    setItems([...(plan?.contentPlan ?? [])]);
  }, [plan?.contentPlan, workItemId]);

  /** Store the items (and an optional status) in the work item's payload. */
  async function savePlan(
    nextItems: Array<ContentPlanItem>,
    extraPayload?: Pick<SeoPayload, "seo_plan_status">,
  ) {
    setSaving(true);
    try {
      const nextPlan = { ...(plan ?? {}), contentPlan: nextItems };
      const { error } = await supabase
        .from("marketing_work_items")
        .update({
          payload: {
            ...(payload ?? {}),
            seo_plan: nextPlan,
            ...extraPayload,
          },
        })
        .eq("id", workItemId);
      if (error) {
        throw error;
      }
      toast.success("תוכנית התוכן נשמרה");
      onUpdated();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "שמירה נכשלה");
    } finally {
      setSaving(false);
    }
  }

  /** Save the items as approved, then tell the parent. */
  function approve() {
    return savePlan(items, { seo_plan_status: "approved" }).then(() =>
      onApproved?.(),
    );
  }

  /** Ask Carmen to refill the plan from the feedback, then mark it pending. */
  async function reviseWithCarmen() {
    if (!feedback.trim()) {
      toast.error("כתוב הערות לכרמן לפני שליחה");
      return;
    }
    setRevising(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "marketing-seo-plan",
        {
          body: {
            item_id: workItemId,
            mode: "fill",
            prompt: feedback.trim(),
            horizon_months: Number(payload?.seo_horizon_months ?? 3),
          },
        },
      );
      if (error) {
        throw error;
      }
      if (data?.error) {
        throw new Error(String(data.error));
      }
      await supabase
        .from("marketing_work_items")
        .update({
          payload: {
            ...(payload ?? {}),
            seo_plan_status: "pending",
            seo_plan_feedback: feedback.trim(),
          },
        })
        .eq("id", workItemId);
      toast.success("כרמן עדכנה את התוכנית — בדוק ואשר");
      setFeedback("");
      onUpdated();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "עדכון תוכנית נכשל");
    } finally {
      setRevising(false);
    }
  }

  return {
    items,
    setItems,
    feedback,
    setFeedback,
    saving,
    revising,
    savePlan,
    approve,
    reviseWithCarmen,
  };
}
