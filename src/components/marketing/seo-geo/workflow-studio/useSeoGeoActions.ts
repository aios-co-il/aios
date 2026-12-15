import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  seoGeoDb,
  type SeoGeoCalendarEntry,
  type SeoGeoKeyword,
} from "@/lib/seoGeoDb";
import { seoGeoKeys } from "./seoGeoWorkItem";

/** The studio's writes: program settings, keyword and entry approval, gantt, writing and publishing. */
export function useSeoGeoActions(
  workItemId: string,
  onPlanRefresh: () => void,
) {
  const qc = useQueryClient();
  const { programKey, keywordsKey, entriesKey } = seoGeoKeys(workItemId);
  function invalidate() {
    qc.invalidateQueries({ queryKey: programKey });
    qc.invalidateQueries({ queryKey: keywordsKey });
    qc.invalidateQueries({ queryKey: entriesKey });
  }

  const materialize = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke(
        "marketing-seo-materialize",
        { body: { work_item_id: workItemId } },
      );
      if (error) {
        throw error;
      }
      if (data?.error) {
        throw new Error(data.error);
      }
      return data;
    },
    onSuccess: (data) => {
      toast.success(`גאנט: ${data.entries} מאמרים, ${data.keywords} ביטויים`);
      invalidate();
      onPlanRefresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function updateProgram(patch: Record<string, unknown>) {
    const { error } = await seoGeoDb
      .from("seo_geo_programs")
      .update(patch)
      .eq("work_item_id", workItemId);
    if (error) {
      throw error;
    }
    invalidate();
  }

  async function toggleKeyword(row: SeoGeoKeyword, promoted: boolean) {
    const { error } = await seoGeoDb
      .from("seo_geo_keywords")
      .update({ promoted })
      .eq("id", row.id);
    if (error) {
      toast.error(error.message);
    } else {
      invalidate();
    }
  }

  async function setApproval(
    entry: SeoGeoCalendarEntry,
    status: "pending" | "approved",
  ) {
    const { error } = await seoGeoDb
      .from("seo_geo_calendar_entries")
      .update({
        approval_status: status,
        approved_at: status === "approved" ? new Date().toISOString() : null,
        approved_by_carmen: false,
      })
      .eq("id", entry.id);
    if (error) {
      toast.error(error.message);
    } else {
      invalidate();
    }
  }

  async function generateEntry(entryId: string) {
    const { data, error } = await supabase.functions.invoke(
      "marketing-seo-generate-entry",
      { body: { entry_id: entryId } },
    );
    if (error) {
      throw error;
    }
    if (data?.error) {
      throw new Error(data.error);
    }
    toast.success("כרמן כתבה טיוטה");
    invalidate();
  }

  async function publishDue(entryId?: string) {
    const { data, error } = await supabase.functions.invoke(
      "marketing-seo-publish-due",
      {
        body: entryId ? { entry_id: entryId } : { work_item_id: workItemId },
      },
    );
    if (error) {
      throw error;
    }
    if (data?.error) {
      throw new Error(data.error);
    }
    toast.success(`פורסמו ${data.published ?? 0} מאמרים`);
    invalidate();
  }
  return {
    invalidate,
    materialize,
    updateProgram,
    toggleKeyword,
    setApproval,
    generateEntry,
    publishDue,
  };
}
