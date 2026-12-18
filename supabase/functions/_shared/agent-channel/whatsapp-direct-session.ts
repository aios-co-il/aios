import {
  ensureDefaultRoutes,
  insertMessage,
  loadRoute,
  resolveCarmenAgent,
  serviceClient,
} from "./store.ts";
import type { SendContext } from "./types.ts";
import type {
  WhatsAppDirectProvider,
  WhatsAppReplyTarget,
} from "./whatsapp-direct-logic.ts";
import { isWhatsAppDirectOwner } from "./whatsapp-direct-owner.ts";
import type {
  DirectMessage,
  WhatsAppDirectOptions,
} from "./whatsapp-direct-types.ts";
import { openWhatsAppConversation } from "./whatsapp-direct-conversation.ts";
import {
  hebrewWhatsAppRouteLabel,
  routeHebrewName,
} from "../whatsapp-channel/direct-route-label.ts";

/** Opens or reuses the sticky WhatsApp direct conversation for this provider. */
export async function openWhatsAppDirectSession(
  args: DirectMessage,
  command: { provider: WhatsAppDirectProvider; content: string },
  options: WhatsAppDirectOptions = {},
): Promise<
  | { ok: false }
  | {
      ok: true;
      sb: ReturnType<typeof serviceClient>;
      ctx: SendContext;
      replyTarget: WhatsAppReplyTarget;
      idempotencyKey: string;
      sessionMetadata: Record<string, unknown>;
    }
> {
  if (!args.connectionUserId) {
    return { ok: false };
  }

  const sb = serviceClient();
  if (
    !(await isWhatsAppDirectOwner(sb, {
      tenantId: args.tenantId,
      connectionUserId: args.connectionUserId,
      senderPhone: args.senderPhone,
    }))
  ) {
    return { ok: false };
  }

  const carmen = await resolveCarmenAgent(sb, args.tenantId);
  if (!carmen) {
    return { ok: false };
  }
  await ensureDefaultRoutes(sb, args.tenantId, carmen.id);
  const route = await loadRoute(sb, args.tenantId, { slug: command.provider });
  if (!route) {
    return { ok: false };
  }

  const storedLabel = options.projectRoute?.label?.trim() || route.label;
  const agentLabel = options.projectRoute
    ? storedLabel
    : hebrewWhatsAppRouteLabel(command.provider, storedLabel);
  const title = `WhatsApp · ${agentLabel}`;
  const conversationId = await openWhatsAppConversation(sb, {
    tenantId: args.tenantId,
    userId: args.connectionUserId,
    agentId: carmen.id,
    brainRouteId: route.id,
    routingMode: route.route_type,
    title,
  });

  const { data: recent } = await sb
    .from("ai_conversation_messages")
    .select("role, content")
    .eq("tenant_id", args.tenantId)
    .eq("conversation_id", conversationId)
    .eq("event_type", "message")
    .order("created_at", { ascending: false })
    .limit(10);
  const history = (recent || [])
    .reverse()
    .map((row: { role: string; content: string }) => ({
      role: String(row.role),
      content: String(row.content),
    }));

  const idempotencyKey = crypto.randomUUID();
  const replyTarget: WhatsAppReplyTarget = {
    integration_id: args.integrationId,
    phone_number: args.senderPhone,
    connection_user_id: args.connectionUserId,
  };
  await insertMessage(sb, {
    tenant_id: args.tenantId,
    conversation_id: conversationId,
    role: "user",
    speaker: "user",
    channel: command.provider,
    content: command.content,
    idempotency_key: idempotencyKey,
    metadata: {
      input_mode: "typed",
      origin_surface: "whatsapp",
      project_route_id: options.projectRoute?.id ?? null,
      correlation_id: options.correlationId ?? null,
    },
  });

  const ctx: SendContext = {
    tenantId: args.tenantId,
    userId: args.connectionUserId,
    agentId: carmen.id,
    conversationId,
    route,
    content: command.content,
    inputMode: "typed",
    idempotencyKey,
    history,
  };
  return {
    ok: true,
    sb,
    ctx,
    replyTarget,
    idempotencyKey,
    sessionMetadata: {
      reply_whatsapp: replyTarget,
      whatsapp_agent: {
        display_label: agentLabel,
        reply_label: options.projectRoute
          ? routeHebrewName(options.projectRoute)
          : null,
        project_route_id: options.projectRoute?.id ?? null,
        correlation_id: options.correlationId ?? null,
      },
    },
  };
}
