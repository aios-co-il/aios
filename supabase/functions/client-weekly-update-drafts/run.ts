/**
 * One weekly run: a draft for every opted-in active client with a group and a
 * fresh pulse snapshot that shows activity; the rest are reported as skipped.
 */
import { loadCarmenAgent } from "../_shared/carmen/load-carmen-agent.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { composeWeeklyUpdate, hasActivity } from "./compose.ts";
import {
  loadClientGroup,
  loadOptedInClients,
  loadWeeklyFacts,
  type OptedInClient,
} from "./facts.ts";
import { findWeeklyDraft, queueWeeklyDraft, weekKey } from "./queue.ts";

type Db = Pick<DbClient, "from">;

export type RunInput = {
  now: Date;
  tenantId: string | null;
  clientId: string | null;
  /** Compose without queueing, for a check on Staging. */
  dryRun: boolean;
};

export type ClientOutcome = {
  client_id: string;
  tenant_id: string;
  status: "queued" | "already_queued" | "skipped" | "draft";
  reason?: "no_group" | "no_pulse" | "no_activity";
  approval_id?: string;
  text?: string;
};

export async function runWeeklyDrafts(
  db: Db,
  input: RunInput,
): Promise<Array<ClientOutcome>> {
  const week = weekKey(input.now);
  const agents = new Map<string, string | null>();
  const outcomes: Array<ClientOutcome> = [];
  for (const client of await loadOptedInClients(db, input)) {
    outcomes.push(await draftFor(db, client, input, week, agents));
  }
  return outcomes;
}

async function draftFor(
  db: Db,
  client: OptedInClient,
  input: RunInput,
  week: string,
  agents: Map<string, string | null>,
): Promise<ClientOutcome> {
  const base = { client_id: client.id, tenant_id: client.tenant_id };
  const group = await loadClientGroup(db, client);
  if (!group) {
    return { ...base, status: "skipped", reason: "no_group" };
  }
  const facts = await loadWeeklyFacts(db, client, input.now);
  if (!facts) {
    return { ...base, status: "skipped", reason: "no_pulse" };
  }
  if (!hasActivity(facts)) {
    return { ...base, status: "skipped", reason: "no_activity" };
  }
  const text = composeWeeklyUpdate(facts);
  if (input.dryRun) {
    return { ...base, status: "draft", text };
  }
  const key = { tenantId: client.tenant_id, clientId: client.id, week };
  const existing = await findWeeklyDraft(db, key);
  if (existing) {
    return { ...base, status: "already_queued", approval_id: existing };
  }
  if (!agents.has(client.tenant_id)) {
    const agent = await loadCarmenAgent(db, client.tenant_id, {
      activeOnly: false,
    });
    agents.set(client.tenant_id, agent?.id ?? null);
  }
  const approvalId = await queueWeeklyDraft(
    db,
    {
      ...key,
      agentId: agents.get(client.tenant_id) ?? null,
      clientName: client.name,
      groupId: group.id,
      groupName: group.name,
      text,
    },
    input.now,
  );
  return { ...base, status: "queued", approval_id: approvalId };
}
