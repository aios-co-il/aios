/**
 * The people we know change budgets for us. The platforms name a person by
 * their own id, which AIOS does not store, so a person is known when their
 * Google email or full Meta name is a member's of the tenant, when they
 * changed budgets in two or more of the tenant's ad accounts before the days
 * being checked, or when the owner dismissed a finding about them as a false
 * alarm. A stranger who enters several accounts today is still a stranger.
 */
import { throwIf } from "../../../_shared/manager-round/db-error.ts";
import { asRecord } from "../../../_shared/reconcile/json.ts";
import type { DbClient } from "../../../_shared/supabase-clients.ts";
import type { AccountHistory, BudgetEvent } from "./types.ts";

/** Actor key to the ISO time of the person's last known change. */
export type KnownPeople = Record<string, string>;

/** A person who changed nothing for this long is no longer known. */
const FORGET_AFTER_MS = 90 * 86_400_000;

/** Accounts a person must have worked in: a client's own staff touch only theirs. */
const MIN_ACCOUNTS = 2;

/** Google keys and Meta names of the tenant's members. */
export async function loadMemberKeys(
  db: Pick<DbClient, "from">,
  tenantId: string,
): Promise<Set<string>> {
  const members = await db
    .from("tenant_users")
    .select("user_id")
    .eq("tenant_id", tenantId);
  throwIf(members.error, "tenant_users");
  const ids = (members.data ?? []).map((row) => row.user_id);
  const profiles = await db
    .from("profiles")
    .select("email, full_name")
    .in("id", ids);
  throwIf(profiles.error, "profiles");
  return new Set(
    (profiles.data ?? []).flatMap((row) =>
      [`google:${row.email.toLowerCase()}`].concat(
        metaNameKey(row.full_name) ?? [],
      ),
    ),
  );
}

/** True when a member of the tenant made the change, by Google email or full Meta name. */
export function isMember(event: BudgetEvent, members: Set<string>): boolean {
  const { actorKey, actorName } = event;
  if (!actorKey) {
    return false;
  }
  const name = actorKey.startsWith("meta:") ? metaNameKey(actorName) : null;
  return members.has(actorKey) || (name !== null && members.has(name));
}

/** A full name as a member key; null for a single word, which many people share. */
function metaNameKey(name: string | null): string | null {
  const words = (name ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  return words.length > 1 ? `meta-name:${words.join(" ")}` : null;
}

/** The people of findings the tenant's owner dismissed as false alarms, as known since then. */
export async function loadConfirmedPeople(
  db: Pick<DbClient, "from">,
  tenantId: string,
  now: Date,
): Promise<KnownPeople> {
  const { data, error } = await db
    .from("carmen_findings")
    .select("evidence, resolved_at")
    .eq("tenant_id", tenantId)
    .eq("kind", "budget_change")
    .eq("status", "dismissed")
    .not("resolved_by", "is", null)
    .gte("resolved_at", new Date(now.getTime() - FORGET_AFTER_MS).toISOString())
    .order("resolved_at");
  throwIf(error, "carmen_findings dismissed");
  const confirmed: KnownPeople = {};
  for (const { evidence, resolved_at } of data ?? []) {
    const keys = asRecord(evidence).unknown_actors;
    for (const key of Array.isArray(keys) ? keys : []) {
      confirmed[String(key)] = String(resolved_at);
    }
  }
  return confirmed;
}

/** The people stored by earlier runs plus those the histories show at work before `windowStart`. */
export function knownPeople(
  stored: unknown,
  histories: ReadonlyArray<AccountHistory>,
  windowStart: Date,
  now: Date,
): KnownPeople {
  const known: KnownPeople = {};
  for (const [key, at] of Object.entries(asRecord(stored))) {
    if (now.getTime() - Date.parse(String(at)) < FORGET_AFTER_MS) {
      known[key] = String(at);
    }
  }
  for (const [key, seen] of earlierWork(histories, windowStart)) {
    if (seen.accounts.size >= MIN_ACCOUNTS || key in known) {
      known[key] = seen.last > (known[key] ?? "") ? seen.last : known[key];
    }
  }
  return known;
}

/** Each person's accounts and last change before `windowStart`. */
function earlierWork(
  histories: ReadonlyArray<AccountHistory>,
  windowStart: Date,
): Map<string, { accounts: Set<string>; last: string }> {
  const work = new Map<string, { accounts: Set<string>; last: string }>();
  for (const { account, events } of histories) {
    for (const { actorKey, at } of events) {
      if (!actorKey || at >= windowStart.toISOString()) {
        continue;
      }
      const seen = work.get(actorKey) ?? { accounts: new Set(), last: at };
      seen.accounts.add(account.key);
      seen.last = at > seen.last ? at : seen.last;
      work.set(actorKey, seen);
    }
  }
  return work;
}
