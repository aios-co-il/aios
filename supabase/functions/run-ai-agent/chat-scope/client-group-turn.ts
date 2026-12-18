import type { DbClient } from "../../_shared/supabase-clients.ts";
import { findGroupClients } from "../../_shared/carmen/client-group-audience.ts";
import { isGroupTurn } from "./resolve.ts";
import type { ChatScopeInput } from "./types.ts";

/**
 * Whether this turn is in a client's WhatsApp group, by the one rule of which
 * clients a group belongs to; a failed lookup counts as a client's group.
 */
export async function isClientGroupTurn(
  supabase: Pick<DbClient, "from" | "rpc">,
  input: ChatScopeInput,
): Promise<boolean> {
  if (!isGroupTurn(input.waNotify)) {
    return false;
  }
  const group = await findGroupClients(supabase, {
    tenantId: input.tenantId,
    chatId: String(input.waNotify?.chat_id || ""),
  });
  return group.status !== "none";
}
