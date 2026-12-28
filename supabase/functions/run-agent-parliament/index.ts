import { json } from "../_shared/http/cors-json.ts";
import { corsHeaders } from "../_shared/cors.ts";
import {
  applyBrainLimit,
  BRAIN,
  brainLevel,
} from "../_shared/carmen/brain-access.ts";
import {
  brainDenied,
  loadCarmenAccessRow,
} from "../_shared/carmen/brain-guard.ts";
import { requireAuth } from "../_shared/security.ts";
import {
  cancelParliament,
  clarifyParliamentSeat,
  forceContinueParliament,
  forceSynthesizeParliament,
  startParliament,
} from "../_shared/agent-channel/parliament.ts";
import {
  ensureConversation,
  loadRoute,
  resolveCarmenAgent,
  serviceClient,
  userHasTenantAccess,
} from "../_shared/agent-channel/store.ts";
import { readHistory, readParliamentBody } from "./request.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "POST only" }, 405, corsHeaders);
  }

  const auth = await requireAuth(req);
  if (!auth || auth.kind !== "user" || !auth.userId) {
    return json({ error: "Unauthorized" }, 401, corsHeaders);
  }

  const body = await readParliamentBody(req);

  if (!body) {
    return json({ error: "Invalid request" }, 400, corsHeaders);
  }

  const tenantId = (body.tenant_id || "").trim();

  if (!tenantId) {
    return json({ error: "tenant_id is required" }, 400, corsHeaders);
  }
  const sb = serviceClient();
  if (!(await userHasTenantAccess(sb, auth.userId, tenantId))) {
    return json({ error: "Forbidden" }, 403, corsHeaders);
  }

  const action = body.action || "start";
  const conversationId = body.conversation_id || "";

  if (action === "cancel") {
    if (!conversationId) {
      return json({ error: "conversation_id is required" }, 400, corsHeaders);
    }
    await cancelParliament(conversationId);
    return json({ ok: true, status: "idle" }, 200, corsHeaders);
  }

  // Per-user Carmen permissions: every other action needs the parliament
  // grant, the same check agent-channel-send applies.
  const carmen = await resolveCarmenAgent(sb, tenantId);
  if (!carmen) {
    return json({ error: "No Carmen agent" }, 400, corsHeaders);
  }
  const level = brainLevel(
    await loadCarmenAccessRow(sb, tenantId, carmen.id, auth.userId),
    BRAIN.parliament,
  );
  if (!level) {
    return brainDenied("parliament");
  }
  const limit = (text: string) => applyBrainLimit(level, text);

  if (action === "continue") {
    if (!conversationId) {
      return json({ error: "conversation_id is required" }, 400, corsHeaders);
    }
    return json(
      await forceContinueParliament(conversationId),
      200,
      corsHeaders,
    );
  }
  if (action === "synthesize") {
    if (!conversationId) {
      return json({ error: "conversation_id is required" }, 400, corsHeaders);
    }
    return json(
      await forceSynthesizeParliament(conversationId),
      200,
      corsHeaders,
    );
  }

  if (action === "clarify") {
    const provider = body.provider || "";
    const question = (body.content || body.question || "").trim();

    if (!conversationId || !question) {
      return json(
        { error: "conversation_id and content are required" },
        400,
        corsHeaders,
      );
    }
    if (provider !== "cursor" && provider !== "grok") {
      return json(
        { error: "clarify only supports cursor or grok" },
        400,
        corsHeaders,
      );
    }
    return json(
      await clarifyParliamentSeat(conversationId, provider, limit(question)),
      200,
      corsHeaders,
    );
  }

  const content = (body.content || body.goal || "").trim();

  if (!content) {
    return json({ error: "content is required" }, 400, corsHeaders);
  }
  const route = await loadRoute(sb, tenantId, {
    slug: "parliament",
    routeId: body.brain_route_id,
  });
  if (!route) {
    return json({ error: "parliament route missing" }, 400, corsHeaders);
  }
  const conv = await ensureConversation(sb, {
    conversationId: body.conversation_id || null,
    tenantId,
    userId: auth.userId,
    agentId: carmen.id,
    route,
    title: content,
  });
  const result = await startParliament({
    tenantId,
    userId: auth.userId,
    agentId: carmen.id,
    conversationId: conv.id,
    route,
    content: limit(content),
    inputMode: "typed",
    idempotencyKey: body.idempotency_key || crypto.randomUUID(),
    history: readHistory(body.conversation_history),
  });

  return json(result, 200, corsHeaders);
});
