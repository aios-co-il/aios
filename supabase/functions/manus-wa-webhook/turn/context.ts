import type { InboundHandle } from "../../_shared/project-routes/inbound.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { gatewayOf, manusInbound } from "../inbound-message.ts";
import type { LineRow } from "../line/find-line.ts";
import type { JsonRecord } from "../payload/pick-obj.ts";
import type { ManusEvent } from "../payload/normalize.ts";
import type { MediaAuth } from "../voice/media.ts";
import type { VoiceResolveResult } from "../voice/types.ts";

/** The line that received the event, and what reading and answering on it needs. */
export type ManusLine = {
  supabase: DbClient;
  integ: LineRow;
  settings: JsonRecord;
  tenantId: string;
  connectionUserId: string | null;
  inbound: InboundHandle;
  mediaAuth: MediaAuth;
};

/** The message's text and its voice metadata, as the line read them. */
export type TurnText = {
  messageId: string;
  messageText: string;
  voiceMeta: VoiceResolveResult["voiceMeta"];
  resolvedMsg: VoiceResolveResult;
};

/** The line's tenant, owner, reaction handle and media credentials. */
export function openLine(
  supabase: DbClient,
  integ: LineRow,
  settings: JsonRecord,
  event: ManusEvent,
): ManusLine {
  const tenantId = integ.tenant_id;
  // An integration may have no owner; downstream session lookups handle null.
  const connectionUserId = integ.user_id ?? null;

  // Credentials + diagnostics for resolving inbound voice-note media.
  const lineGateway = gatewayOf(settings);
  // The message's own handle: its quote and its 👀/✅ reaction, in a private chat or a group.
  const inbound = manusInbound(
    event.payload,
    integ.api_key,
    fetch,
    lineGateway,
  );
  const mediaAuth: MediaAuth = {
    apiKey: integ.api_key as string | undefined,
    gateway: lineGateway,
    supabase,
    tenantId,
  };
  return {
    supabase,
    integ,
    settings,
    tenantId,
    connectionUserId,
    inbound,
    mediaAuth,
  };
}
