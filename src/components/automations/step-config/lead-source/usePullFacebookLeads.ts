import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { pullRangeStart, toPulledLead } from "./pulledLeads";
import type { LeadSourceSettings, PulledLead } from "./types";

/**
 * Pulls recent leads of the chosen form for preview: syncs the form from
 * Facebook first (best effort), then reads the tenant's matching leads.
 */
export function usePullFacebookLeads(
  tenantId: string | undefined,
  configuration: LeadSourceSettings,
) {
  const { toast } = useToast();
  const [fetching, setFetching] = useState(false);
  const [leads, setLeads] = useState<Array<PulledLead>>([]);
  const [index, setIndex] = useState(0);
  const [range, setRange] = useState<string>("last_week");

  async function pull() {
    if (
      !tenantId ||
      !configuration?.facebook_form_id ||
      !configuration?.facebook_integration_id
    ) {
      toast({
        title: "חסרים נתונים",
        description: "יש לבחור טופס ואינטגרציה קודם",
        variant: "destructive",
      });
      return;
    }
    setFetching(true);
    setLeads([]);
    setIndex(0);
    try {
      const formId = configuration.facebook_form_id;
      const fromDate = pullRangeStart(range, new Date());
      try {
        await supabase.functions.invoke("sync-facebook-leads", {
          body: {
            tenant_id: tenantId,
            integration_id: configuration.facebook_integration_id,
            form_id: formId,
            since_date: fromDate || configuration.sync_since_date || undefined,
            days: range === "all" ? 90 : undefined,
          },
        });
      } catch (syncErr) {
        console.warn(
          "sync-facebook-leads invoke failed (continuing with local query):",
          syncErr,
        );
      }
      let query = supabase
        .from("leads")
        .select("*")
        .eq("tenant_id", tenantId)
        .ilike("notes", `%${formId}%`)
        .order("created_at", { ascending: false });
      if (fromDate) {
        query = query.gte("created_at", fromDate);
      }
      const { data: recentLeads } = await query.limit(50);
      if (recentLeads && recentLeads.length > 0) {
        const parsed = recentLeads.map(toPulledLead);
        setLeads(parsed);
        toast({
          title: `${parsed.length} לידים נמשכו`,
          description: `מציג ליד 1 מתוך ${parsed.length}`,
        });
      } else {
        toast({
          title: "לא נמצאו לידים",
          description: "אין לידים מטופס זה בטווח הנבחר",
          variant: "destructive",
        });
      }
    } catch (err) {
      console.error("Error pulling lead:", err);
      toast({
        title: "שגיאה",
        description: "לא ניתן למשוך לידים",
        variant: "destructive",
      });
    } finally {
      setFetching(false);
    }
  }

  return { fetching, leads, index, setIndex, range, setRange, pull };
}
