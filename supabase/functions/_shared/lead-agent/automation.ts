import {
  readCarmenConfig,
  TENANT_LEADS_SCOPE,
  type CarmenAutomationConfig,
} from "../carmen-config.ts";
import { manusLineRole } from "../carmen-connection-role.ts";
import type { DbClient } from "../supabase-clients.ts";

/** An active sales-agent automation, on a gateway line its own org owns. */
export type LeadAutomation = {
  id: string;
  agentId: string;
  line: LeadLine;
  instructions: string | null;
  /** The response statuses of the leads it answers; empty is every lead. */
  responseStatuses: Array<string>;
  /** What a new lead gets first; null when the org did not turn it on. */
  firstMessage: string | null;
  /** What a lead who never answered gets after an hour, a day and three days; null is off. */
  followUps: Array<string | null>;
  /** What a lead with a meeting gets the day before; null is off. */
  meetingReminder: string | null;
};

/** The org's own gateway line the agent talks on, and the user who owns it. */
export type LeadLine = { id: string; user_id: string | null };

/**
 * The org's active automations limited to its own leads (scope tenant_leads), oldest first. Each
 * one names an agent and is pinned to an active gateway line that this org owns: a line shared
 * from another org, or an automation with no line, never talks to leads. Throws when a read fails.
 */
export async function findLeadAutomations(
  db: DbClient,
  tenantId: string,
  integrationId?: string,
): Promise<Array<LeadAutomation>> {
  const steps = (await leadTriggerSteps(db, tenantId)).filter(
    (step) => !integrationId || step.integrationId === integrationId,
  );
  if (steps.length === 0) {
    return [];
  }

  const [activeIds, lines] = await Promise.all([
    activeAutomationIds(
      db,
      tenantId,
      steps.map((step) => step.automationId),
    ),
    ownGatewayLines(
      db,
      tenantId,
      steps.map((step) => step.integrationId),
    ),
  ]);
  return steps.flatMap((step) => {
    const line = lines.get(step.integrationId);
    return line && activeIds.has(step.automationId)
      ? [
          {
            id: step.automationId,
            agentId: step.agentId,
            line,
            instructions: trimmed(step.config.carmen_instructions),
            responseStatuses: step.config.carmen_lead_response_statuses ?? [],
            firstMessage: trimmed(step.config.carmen_lead_first_message),
            followUps: [
              step.config.carmen_lead_follow_up_hour,
              step.config.carmen_lead_follow_up_day,
              step.config.carmen_lead_follow_up_three_days,
            ].map(trimmed),
            meetingReminder: trimmed(step.config.carmen_lead_meeting_reminder),
          },
        ]
      : [];
  });
}

type LeadStep = {
  automationId: string;
  agentId: string;
  integrationId: string;
  config: CarmenAutomationConfig;
};

/** The org's sales-agent trigger steps that name both an agent and a line. */
async function leadTriggerSteps(
  db: DbClient,
  tenantId: string,
): Promise<Array<LeadStep>> {
  const { data, error } = await db
    .from("automation_flow_steps")
    .select("automation_id, configuration")
    .eq("tenant_id", tenantId)
    .eq("step_type", "trigger")
    .eq("action_type", "carmen_whatsapp_session")
    .order("created_at", { ascending: true });
  if (error) {
    throw new Error(`lead agent: trigger steps: ${error.message}`);
  }
  return (data ?? []).flatMap((row) => {
    const config = readCarmenConfig(row.configuration);
    const agentId = trimmed(config.agent_id);
    const integrationId = trimmed(config.carmen_integration_id);
    if (config.carmen_scope_mode !== TENANT_LEADS_SCOPE) {
      return [];
    }
    if (!agentId || !integrationId) {
      console.warn("[lead-agent] automation has no agent or no line", {
        tenantId,
        automationId: row.automation_id,
      });
      return [];
    }
    return [
      { automationId: row.automation_id, agentId, integrationId, config },
    ];
  });
}

/** Which of these automations are switched on. */
async function activeAutomationIds(
  db: DbClient,
  tenantId: string,
  ids: Array<string>,
): Promise<Set<string>> {
  const { data, error } = await db
    .from("automations")
    .select("id")
    .eq("tenant_id", tenantId)
    .in("id", ids)
    .eq("active", true);
  if (error) {
    throw new Error(`lead agent: automations: ${error.message}`);
  }
  return new Set((data ?? []).map((row) => row.id));
}

/** The active gateway lines among these ids that this org owns and answers on. */
async function ownGatewayLines(
  db: DbClient,
  tenantId: string,
  ids: Array<string>,
): Promise<Map<string, LeadLine>> {
  const { data, error } = await db
    .from("tenant_integrations")
    .select("id, user_id, settings")
    .eq("tenant_id", tenantId)
    .in("id", ids)
    .eq("integration_type", "manus_wa")
    .eq("is_active", true);
  if (error) {
    throw new Error(`lead agent: lines: ${error.message}`);
  }
  return new Map(
    (data ?? [])
      .filter((row) => manusLineRole(row.settings) !== "none")
      .map((row) => [row.id, { id: row.id, user_id: row.user_id }]),
  );
}

/** The text without outer spaces, or null when there is none. */
function trimmed(value: string | null | undefined): string | null {
  return value?.trim() || null;
}
