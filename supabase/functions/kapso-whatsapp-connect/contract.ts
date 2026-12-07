// What the connect handler and its line writer share: the dependencies, the
// caller and the refusal that becomes an error response.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { KapsoPlatform } from "./platform.ts";

export type KapsoConnectDeps = {
  admin: SupabaseClient;
  /** Null when KAPSO_API_KEY or KAPSO_WEBHOOK_SECRET is missing. */
  platform: KapsoPlatform | null;
  webhookSecret: string;
  supabaseUrl: string;
  appUrl: string | null;
};

export type Caller = { userId: string; tenantId: string };

export type SavedLine = {
  integration_id: string;
  phone_number_id: string;
  display_phone_number: string | null;
  verified_name: string | null;
};

export class ConnectRefusal extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}
