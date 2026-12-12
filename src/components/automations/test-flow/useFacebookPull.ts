import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { facebookLeadToTestLead } from "./leadNotes";
import type { DateFilter, DateRange, TestLead } from "./types";

interface FacebookPullOptions {
  tenantId: string | null;
  formId: string | null;
  integrationId: string | null;
  dateFilter: DateFilter;
  dateRange: DateRange;
  onPulled: () => void;
}

/** Reads the form's leads straight from Facebook (preview), in the date range. */
async function pullFacebookLeads(options: FacebookPullOptions) {
  const { data, error } = await supabase.functions.invoke(
    "sync-facebook-leads",
    {
      body: {
        tenant_id: options.tenantId,
        integration_id: options.integrationId,
        form_id: options.formId,
        since_date: options.dateFilter.from,
        days: options.dateRange === "last_week" ? 7 : undefined,
        preview: true,
      },
    },
  );
  if (error) {
    throw error;
  }
  if (data?.error) {
    throw new Error(data.error);
  }
  const pulled: Array<TestLead> = (data?.leads || []).map(
    facebookLeadToTestLead,
  );
  const to = options.dateFilter.to
    ? new Date(options.dateFilter.to).getTime()
    : Infinity;
  return pulled.filter((l) => new Date(l.created_at).getTime() < to);
}

/**
 * Leads read straight from Facebook (not from the CRM); null until pulled.
 * A pull covers one date range; changing the range drops it.
 */
export function useFacebookPull(options: FacebookPullOptions) {
  const { toast } = useToast();
  const [isSyncing, setIsSyncing] = useState(false);
  const [fbLeads, setFbLeads] = useState<Array<TestLead> | null>(null);
  useEffect(() => {
    setFbLeads(null);
  }, [options.dateFilter.from, options.dateFilter.to]);

  async function pull() {
    if (!options.tenantId || !options.formId || !options.integrationId) {
      toast({
        title: "חסרים נתונים",
        description: "לא נמצא טופס פייסבוק ב-trigger",
        variant: "destructive",
      });
      return;
    }
    setIsSyncing(true);
    try {
      const inRange = await pullFacebookLeads(options);
      setFbLeads(inRange);
      options.onPulled();
      toast({
        title: "לידים נמשכו מפייסבוק",
        description: `${inRange.length} לידים בטווח הנבחר`,
      });
    } catch (e) {
      console.error(e);
      toast({
        title: "שגיאת סנכרון",
        description: (e as Error | null)?.message || "כשל בסנכרון מפייסבוק",
        variant: "destructive",
      });
    } finally {
      setIsSyncing(false);
    }
  }

  return { fbLeads, isSyncing, pull, reset: () => setFbLeads(null) };
}
