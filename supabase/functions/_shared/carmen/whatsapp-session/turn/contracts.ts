import type { CarmenAutomationConfig } from "../../../carmen-config.ts";
import type { CarmenAutomationContext } from "../../../carmen-connection-role.ts";
import type { mergeCarmenScopeConfig } from "../../../carmen-access-policy.ts";
import type { CarmenWaNotify } from "../../../carmen-session-identity.ts";
import type { DbClient } from "../../../supabase-clients.ts";
import type { GroupReplyLevel } from "../../group-reply-level.ts";
import type { GroupScopeGate } from "../../group-scope.ts";
import type { PersonaSource } from "../../persona-runtime.ts";
import type { PersonaProfile } from "../../personas.ts";
import type { CarmenContext, CarmenHandleResult } from "../contracts.ts";
import type { CarmenSessionAutomation } from "../session-automation.ts";
import type { PersonaTrigger } from "../trigger-keywords.ts";

/** A step that ends the turn answers with the handler's result. */
export type TurnStop = { stop: CarmenHandleResult };

/** A turn whose line has a Carmen automation that may answer it. */
export type CarmenTurn = {
  ctx: CarmenContext;
  supabase: DbClient;
  /** The originating chat JID; every reply goes back here. */
  chatId: string;
  startedAt: number;
  normalizedMsg: string;
  personaSource: PersonaSource | null;
  linePersona: PersonaProfile | null;
  personaTrigger: PersonaTrigger;
  automation: CarmenSessionAutomation;
  cfg: CarmenAutomationConfig;
};

/** The turn with its effective scope: automation settings merged with the access policy. */
export type ScopedTurn = CarmenTurn & {
  automationCtx: CarmenAutomationContext | null;
  idleMinutes: number;
  mergedScope: ReturnType<typeof mergeCarmenScopeConfig>;
  groupScope: GroupScopeGate | null;
};

/** The registered group a group turn came from; null ids for a private chat. */
export type GroupFacts = {
  groupRowId: string | null;
  groupLevel: GroupReplyLevel;
};

/** The turn with its guarded reply route. */
export type RoutedTurn = ScopedTurn &
  GroupFacts & {
    routingAutomationId: string | null;
    routedSend: (toChatId: string, message: string) => Promise<boolean>;
    waNotify: CarmenWaNotify;
  };

/** Who is asking, as the brain is told and as run-ai-agent identifies them. */
export type CallerFacts = {
  identityContext: string;
  callerPhone: string;
};
