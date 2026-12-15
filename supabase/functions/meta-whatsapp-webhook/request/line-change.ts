// One change of a WhatsApp Cloud API delivery, for one connected line.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Database, Json } from "../../_shared/database.types.ts";
import type { MetaWhatsAppMessage } from "../../_shared/meta-whatsapp.ts";
import type { WebhookSource } from "../signature.ts";

export type LineRow =
  Database["public"]["Tables"]["tenant_integrations"]["Row"];

/** The line settings this webhook reads; any other key is kept as it is. */
export type LineSettings = {
  [key: string]: Json | undefined;
  carmen_role?: string;
  graph_version?: string;
  warm_auto_reply_enabled?: boolean;
  warm_auto_reply_text?: string;
  warm_optin_button_payload?: string;
  warm_suppress_carmen?: boolean;
  history_sync_progress?: Json;
};

/** One message delivery status Meta reports. */
export type DeliveryStatus = {
  id?: string;
  status?: string;
  timestamp?: string;
  errors?: Array<Json>;
  conversation?: Json;
};

/** One chunk of a coexistence history sync. */
export type HistoryChunk = {
  metadata?: { progress?: Json };
  errors?: Array<{ message?: string }>;
};

/** The parts of a change's `value` this webhook reads (untrusted JSON). */
export type ChangeValue = {
  metadata?: { phone_number_id?: string; display_phone_number?: string };
  event?: string;
  phone_number?: string;
  disconnection_info?: Json;
  state_sync?: Array<Json>;
  statuses?: Array<DeliveryStatus>;
  contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
  history?: Array<HistoryChunk>;
  messages?: Array<MetaWhatsAppMessage>;
  message_echoes?: Array<MetaWhatsAppMessage>;
};

export type LineChange = {
  admin: DbClient;
  source: WebhookSource;
  /** The entry id as Meta sent it: the WABA. */
  wabaId: string | undefined;
  field: string;
  value: ChangeValue;
  integration: LineRow;
  settings: LineSettings;
  phoneNumberId: string;
};
