import {
  ensureDefaultRoutes,
  insertMessage,
  loadRoute,
  resolveCarmenAgent,
  serviceClient,
} from "./store.ts";
import type { SendContext } from "./types.ts";
import {
  isOwnerSender,
  type WhatsAppDirectProvider,
  type WhatsAppReplyTarget,
} from "./whatsapp-direct-logic.ts";
import type { DirectMessage } from "./whatsapp-direct-types.ts";

/** Opens or reuses the sticky WhatsApp direct conversation for this provider. */
export async function openWhatsAppDirectSession(
  args: DirectMessage,
  command: { provider: WhatsAppDirectProvider; content: string },
): Promise<
  | { ok: false }
  | {
      ok: true;
      sb: ReturnType<typeof serviceClient>;
      ctx: SendContext;
      replyTarget: WhatsAppReplyTarget;
      idempotencyKey: string;
    }
> {
  if (!args.connectionUserId) {
    return { ok: false };
  }

  const sb = serviceClient();
  const [{ data: profile }, { data: memberships }] = await Promise.all([
    sb
      .from("profiles")
      .select("phone, campaigner_id")
      .eq("id", args.connectionUserId)
      .maybeSingle(),
    sb
      .from("tenant_users")
      .select("role")
      .eq("tenant_id", args.tenantId)
      .eq("user_id", args.connectionUserId),
  ]);
  const { data: campaigner } = profile?.campaigner_id
    ? await sb
        .from("campaigners")
        .select("phone")
        .eq("tenant_id", args.tenantId)
        .eq("id", profile.campaigner_id)
        .maybeSingle()
    : { data: null };
  const roles = (memberships || []).map((row: { role: string }) =>
    String(row.role),
  );
  const ownerPhones = [profile?.phone, campaigner?.phone];
  if (!isOwnerSender({ senderPhone: args.senderPhone, ownerPhones, roles })) {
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

  const title = `WhatsApp · ${route.label}`;
  const { data: existing } = await sb
    .from("ai_conversations")
    .select("id")
    .eq("tenant_id", args.tenantId)
    .eq("user_id", args.connectionUserId)
    .eq("brain_route_id", route.id)
    .eq("title", title)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  let conversationId = existing?.id as string | undefined;
  if (!conversationId) {
    const { data, error } = await sb
      .from("ai_conversations")
      .insert({
        user_id: args.connectionUserId,
        tenant_id: args.tenantId,
        title,
        messages: [],
        agent_id: carmen.id,
        brain_route_id: route.id,
        routing_mode: route.route_type,
        status: "idle",
      })
      .select("id")
      .single();
    if (error || !data) {
      throw new Error(
        `Failed to create WhatsApp conversation: ${error?.message || "unknown"}`,
      );
    }
    conversationId = data.id;
  }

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
    conversation_id: conversationId!,
    role: "user",
    speaker: "user",
    channel: command.provider,
    content: command.content,
    idempotency_key: idempotencyKey,
    metadata: { input_mode: "typed", origin_surface: "whatsapp" },
  });

  const ctx: SendContext = {
    tenantId: args.tenantId,
    userId: args.connectionUserId,
    agentId: carmen.id,
    conversationId: conversationId!,
    route,
    content: command.content,
    inputMode: "typed",
    idempotencyKey,
    history,
  };
  return { ok: true, sb, ctx, replyTarget, idempotencyKey };
}
