/**
 * Sends a finished onboarding conversation to the org's marketing onboarding thread, a Carmen
 * project route with purpose 'onboarding' (David, 23.12). It runs after the visitor already has
 * the last reply, so a slow or replaced thread never delays the chat; a failure is logged.
 */
import { continuesSessions } from "../_shared/agent-channel/claude-session.ts";
import {
  PROJECT_ROUTE_COLUMNS,
  type ProjectRoute,
} from "../_shared/project-routes/route.ts";
import { deliverToLiveSession } from "../_shared/project-routes/deliver.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { buildHandoffPrompt, type HandoffSubject } from "./handoff-prompt.ts";
import { CONVERSATION_MESSAGES } from "./limits.ts";
import { loadMessages, type OnboardingLink } from "./store.ts";

/** The title of the owner's conversation that logs these hand-offs. */
export const HANDOFF_CONVERSATION_TITLE = "אונבורדינג · Claude";

/** Hands the conversation to the thread; "skipped" when the org has no onboarding route. */
export async function handOffToMarketing(
  db: DbClient,
  link: OnboardingLink,
  answersText: string,
  env: Record<string, string | undefined> = Deno.env.toObject(),
): Promise<"sent" | "skipped" | "failed"> {
  if (!continuesSessions(env)) {
    return "skipped";
  }
  try {
    const route = await loadOnboardingRoute(db, link.tenantId);
    const subject = route && (await subjectOf(db, link));
    if (!route || !subject) {
      return "skipped";
    }
    const transcript = await loadMessages(
      db,
      link.tenantId,
      link.id,
      CONVERSATION_MESSAGES,
    );
    const prompt = buildHandoffPrompt(subject, answersText, transcript);
    const conversationId = await handoffConversation(db, route);
    const result = await deliverToLiveSession(
      db,
      {
        route,
        content: prompt,
        tenantId: route.tenant_id,
        userId: route.owner_user_id,
        conversationId,
        callerName: null,
        replyWhatsapp: null,
      },
      prompt,
    );
    if (result.status === "failed") {
      console.error(
        `[onboarding-chat] hand-off ${link.id} failed: ${result.error}`,
      );
      return "failed";
    }
    return "sent";
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`[onboarding-chat] hand-off ${link.id} failed: ${detail}`);
    return "failed";
  }
}

/** The org's active onboarding route, or null when it has none. */
async function loadOnboardingRoute(
  db: DbClient,
  tenantId: string,
): Promise<ProjectRoute | null> {
  const { data, error } = await db
    .from("carmen_project_routes")
    .select(PROJECT_ROUTE_COLUMNS)
    .eq("tenant_id", tenantId)
    .eq("purpose", "onboarding")
    .eq("active", true)
    .maybeSingle();
  if (error) {
    throw new Error(`onboarding route lookup: ${error.message}`);
  }
  return data;
}

/** The lead or client the link was made for, with its name, read in the link's org. */
async function subjectOf(
  db: DbClient,
  link: OnboardingLink,
): Promise<HandoffSubject | null> {
  const kind = link.clientId ? "client" : link.leadId ? "lead" : null;
  const id = link.clientId ?? link.leadId;
  if (!kind || !id) {
    return null;
  }
  // A lead has no `name` column: the visitor is its contact, or its company when none was given.
  const { data, error } =
    kind === "client"
      ? await db
          .from("clients")
          .select("name")
          .eq("tenant_id", link.tenantId)
          .eq("id", id)
          .maybeSingle()
      : await db
          .from("leads")
          .select("contact_name, company_name")
          .eq("tenant_id", link.tenantId)
          .eq("id", id)
          .maybeSingle();
  if (error) {
    throw new Error(`${kind} lookup: ${error.message}`);
  }
  return { kind, id, name: nameOf(data), linkId: link.id };
}

/** The name on a client's row, or on a lead's: the contact, else the company. */
function nameOf(
  row:
    | { name: string }
    | { contact_name: string | null; company_name: string }
    | null,
): string | null {
  if (!row) {
    return null;
  }
  return "name" in row ? row.name : row.contact_name || row.company_name;
}

/** The route owner's hand-off log conversation, created on first use. */
async function handoffConversation(
  db: DbClient,
  route: ProjectRoute,
): Promise<string> {
  const { data: existing, error } = await db
    .from("ai_conversations")
    .select("id")
    .eq("tenant_id", route.tenant_id)
    .eq("user_id", route.owner_user_id)
    .eq("title", HANDOFF_CONVERSATION_TITLE)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`hand-off conversation lookup: ${error.message}`);
  }
  if (existing) {
    return existing.id;
  }
  const { data: created, error: insertError } = await db
    .from("ai_conversations")
    .insert({
      tenant_id: route.tenant_id,
      user_id: route.owner_user_id,
      title: HANDOFF_CONVERSATION_TITLE,
    })
    .select("id")
    .single();
  if (insertError) {
    throw new Error(`hand-off conversation create: ${insertError.message}`);
  }
  return created.id;
}
