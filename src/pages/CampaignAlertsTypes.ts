import type { ALERT_FILTERS } from "./isAlertFilter";
import type { Json } from "@/integrations/supabase/types";

export type Alert = {
  id: string;
  client_id: string | null;
  campaign_id: string;
  campaign_name: string | null;
  ad_account_id: string | null;
  alert_type: string;
  severity: "info" | "warning" | "critical";
  details: Json;
  acknowledged_at: string | null;
  resolved_at: string | null;
  created_at: string;
};

export type ClientWithIntegration = {
  id: string;
  name: string;
  meta_ads_account_id: string | null;
  google_ads_account_id: string | null;
};

export type AlertFilter = (typeof ALERT_FILTERS)[number];
