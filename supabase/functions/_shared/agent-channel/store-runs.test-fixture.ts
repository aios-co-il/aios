// Calls one store.ts helper the way a store.characterization.test.ts
// scenario names it.
// deno-lint-ignore-file no-explicit-any
import type { Scenario } from "./direct-network.test-fixture.ts";

const ROUTE = { id: "r-1", route_type: "cloud", slug: "cursor" };

export function runStore(s: any, sb: any, sc: Scenario): Promise<unknown> {
  const o: any = sc.options ?? {};
  const message = {
    tenant_id: "t1",
    conversation_id: "c1",
    role: "assistant",
    speaker: o.speaker,
    channel: o.speaker ? "cursor" : undefined,
    content: o.title,
    event_type: o.eventType,
    idempotency_key: o.idempotencyKey,
    metadata: o.metadata,
  };
  const session = {
    tenant_id: "t1",
    conversation_id: "c1",
    brain_route_id: o.routeId,
    provider: o.provider,
    ...o.session,
    metadata: o.metadata,
  };
  const calls: Record<string, () => Promise<unknown> | unknown> = {
    access: () => s.userHasTenantAccess(sb, "u1", "t1"),
    carmen: () => s.resolveCarmenAgent(sb, "t1"),
    routes: () => s.ensureDefaultRoutes(sb, "t1", o.agentId),
    loadRoute: () =>
      s.loadRoute(sb, "t1", { routeId: o.routeId, slug: o.slug }),
    conversation: () =>
      s.ensureConversation(sb, {
        conversationId: o.conversationId,
        tenantId: "t1",
        userId: "u1",
        agentId: o.agentId,
        route: ROUTE,
        title: o.title,
      }),
    status: () => s.setConversationStatus(sb, "c1", o.status, o.extra),
    insert: () => s.insertMessage(sb, message),
    findMessage: () => s.findMessageByIdempotency(sb, "t1", "idem-1"),
    running: () => s.getRunningSession(sb, "c1", o.provider),
    latest: () => s.getLatestSession(sb, "c1", o.provider),
    upsert: () => s.upsertRunningSession(sb, session),
    complete: () =>
      o.sessionStatus
        ? s.completeSession(sb, "sess-1", o.sessionStatus)
        : s.completeSession(sb, "sess-1"),
    loadSession: () => s.loadSession(sb, "sess-1"),
    callbackSession: () => s.resolveCallbackSessionForTenant(sb, "t1", o.hint),
    log: () =>
      s.logChannelAction(sb, {
        tenantId: "t1",
        agentId: o.agentId,
        runId: o.runId,
        action: "channel_send_cursor",
        details: { a: 1 },
        status: o.logStatus,
        error: o.logError,
      }),
    duplicate: () =>
      s.duplicateSendResult({ id: "m", metadata: o.metadata ?? null }),
  };
  return Promise.resolve(calls[sc.fn]());
}
