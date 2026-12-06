// The signed-in user's Microsoft connection: its status for the app, and
// disconnect. Neither ever returns the tokens.
import { type DbClient, serviceClient } from "../_shared/supabase-clients.ts";
import type { MicrosoftConnectionStatus } from "./types.ts";

/** The caller's connected Microsoft address and account type; never the tokens. */
export async function connectionStatus(
  caller: DbClient,
): Promise<MicrosoftConnectionStatus> {
  const { data, error } = await caller
    .rpc("get_user_microsoft_connection")
    .maybeSingle();
  if (error) {
    throw error;
  }
  return {
    connected: !!data,
    microsoft_email: data?.microsoft_email ?? null,
    account_type: accountType(data?.account_type),
    needs_reconnect: data?.needs_reconnect ?? false,
  };
}

/** The stored account type, narrowed to the values the table allows. */
function accountType(value: string | undefined) {
  return value === "work" || value === "personal" ? value : null;
}

/** Deletes the user's Microsoft connection; its trigger removes the tokens from Vault. */
export async function disconnect(userId: string): Promise<void> {
  const { error } = await serviceClient()
    .from("microsoft_connections")
    .delete()
    .eq("user_id", userId);
  if (error) {
    throw error;
  }
}
