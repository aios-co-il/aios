import type { BrainAccessRow } from "../_shared/carmen/brain-access.ts";
import type { serviceClient } from "../_shared/agent-channel/store.ts";

/** The JSON body the app posts; every field is checked where it is read. */
export interface SendBody {
  action?: unknown;
  tenant_id?: unknown;
  agent_id?: unknown;
  conversation_id?: unknown;
  content?: unknown;
  command_text?: unknown;
  question?: unknown;
  provider?: unknown;
  brain_slug?: unknown;
  brain_route_id?: unknown;
  attachments?: unknown;
  input_mode?: unknown;
  idempotency_key?: unknown;
  context_metadata?: unknown;
  active_skin?: unknown;
  conversation_history?: unknown;
}

/** A request that passed auth, tenant membership and the Carmen agent check. */
export interface ChannelRequest {
  sb: ReturnType<typeof serviceClient>;
  userId: string;
  tenantId: string;
  agentId: string;
  accessRow: BrainAccessRow;
  action: string;
  body: SendBody;
}
