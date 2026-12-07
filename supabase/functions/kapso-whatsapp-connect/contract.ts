// What the connect handler and its line writer share: the dependencies, the
// caller and the refusal that becomes an error response.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { KapsoPlatform } from "./platform.ts";
import type { KapsoConnectErrorCode } from "./response.ts";

export type KapsoConnectDeps = {
  admin: SupabaseClient;
  /** Null when KAPSO_API_KEY or KAPSO_WEBHOOK_SECRET is missing. */
  platform: KapsoPlatform | null;
  webhookSecret: string;
  supabaseUrl: string;
  appUrl: string | null;
};

export type Caller = {
  userId: string;
  tenantId: string;
  isSuperAdmin: boolean;
};

export class ConnectRefusal extends Error {
  constructor(
    readonly status: number,
    readonly code: KapsoConnectErrorCode,
  ) {
    super(code);
  }
}
