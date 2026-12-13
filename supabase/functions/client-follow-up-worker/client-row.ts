// The client row the worker reads, its two follow-up notifications, the
// marker columns that record them, and a recipient.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** The worker's service-role client. */
export type WorkerClient = SupabaseClient;

export type NotificationType =
  "client_follow_up_reminder" | "client_follow_up_reminder_manager";

export type ClientRow = {
  id: string;
  tenant_id: string | null;
  agency_id: string;
  name: string;
  status: string;
  follow_up_date: string | null;
  follow_up_campaigner_notified_at: string | null;
  follow_up_manager_notified_at: string | null;
};

/** The column that records one follow-up notification as claimed or sent. */
export type Marker =
  "follow_up_campaigner_notified_at" | "follow_up_manager_notified_at";

export type Recipient = {
  id: string | null;
  full_name: string;
  phone: string;
};

export const CLIENT_COLUMNS =
  "id,tenant_id,agency_id,name,status,follow_up_date,follow_up_campaigner_notified_at,follow_up_manager_notified_at";
