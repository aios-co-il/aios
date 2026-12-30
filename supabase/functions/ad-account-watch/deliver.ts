/** Sends the waiting messages, one WhatsApp per recipient and sending line. */
import { isRecord } from "../_shared/is-record.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { isDaytime } from "../_shared/time/daytime.ts";
import { MAY_HAVE_LEFT_STATUSES } from "../_shared/whatsapp/send-result.ts";
import type { ScopeCheck, WaitingIncident } from "./check-scope.ts";
import { watchMessage } from "./message.ts";
import { recipientPhone } from "./recipient.ts";

/** Outcomes after which a repeat could reach the phone twice. */
const MAY_HAVE_LEFT = ["delivery_unknown", "duplicate_skipped"];

type Db = Pick<DbClient, "from" | "rpc">;

type Owned = { tenantId: string; incident: WaitingIncident };

type Outbox = { sendTenantId: string; phone: string; items: Array<Owned> };

/** Sends what may go out now and returns how many messages left. */
export async function deliverPending(input: {
  db: Db;
  fetchImpl: typeof fetch;
  env: (name: string) => string | undefined;
  checks: Array<ScopeCheck>;
  now: Date;
}): Promise<number> {
  const { db, now } = input;
  let sent = 0;
  for (const outbox of await outboxes(db, input.checks, now)) {
    const claimed: Array<Owned> = [];
    for (const item of outbox.items) {
      if (await claim(db, item, now)) {
        claimed.push(item);
      }
    }
    if (!claimed.length) {
      continue;
    }
    const message = watchMessage(claimed.map(({ incident }) => incident));
    if (await notify(input, outbox, message)) {
      sent++;
    } else {
      await Promise.all(claimed.map((item) => release(db, item)));
    }
  }
  return sent;
}

/** The waiting incidents grouped by line and phone, without those held for the night. */
async function outboxes(
  db: Db,
  checks: Array<ScopeCheck>,
  now: Date,
): Promise<Array<Outbox>> {
  const byTarget = new Map<string, Outbox>();
  for (const { scope, waiting } of checks) {
    if (!waiting.length || (scope.daytime_only && !isDaytime(now))) {
      continue;
    }
    const phone = await recipientPhone(db, scope);
    if (!phone) {
      continue;
    }
    const key = `${scope.send_tenant_id}:${phone}`;
    const outbox = byTarget.get(key) ?? {
      sendTenantId: scope.send_tenant_id,
      phone,
      items: [],
    };
    outbox.items.push(
      ...waiting.map((incident) => ({ tenantId: scope.tenant_id, incident })),
    );
    byTarget.set(key, outbox);
  }
  return [...byTarget.values()];
}

/** Takes the message off the row before sending, so overlapping runs send it once. */
async function claim(
  db: Db,
  { tenantId, incident }: Owned,
  now: Date,
): Promise<boolean> {
  const at = now.toISOString();
  const update = db
    .from("ad_account_watch_incidents")
    .update({
      pending: null,
      ...(incident.pending === "reminder"
        ? { reminded_at: at }
        : { notified_at: at }),
    })
    .eq("tenant_id", tenantId)
    .eq("ad_account_id", incident.ad_account_id)
    .eq("pending", incident.pending ?? "");
  // A problem that changed since this read is told by the read that saw it.
  const { data, error } = await (
    incident.problem === null
      ? update.is("problem", null)
      : update.eq("problem", incident.problem)
  ).select("ad_account_id");
  if (error) {
    console.error("[ad-account-watch] claim failed", error.message);
  }
  return !!data?.length;
}

/** Puts an unsent message back for the next run. */
async function release(db: Db, { tenantId, incident }: Owned): Promise<void> {
  const { error } = await db
    .from("ad_account_watch_incidents")
    .update({
      pending: incident.pending,
      notified_at: incident.notified_at,
      reminded_at: incident.reminded_at,
    })
    .eq("tenant_id", tenantId)
    .eq("ad_account_id", incident.ad_account_id)
    .is("pending", null);
  if (error) {
    console.error("[ad-account-watch] release failed", error.message);
  }
}

/** Sends through claude-notify, which picks Carmen's line; true unless nothing left. */
async function notify(
  input: {
    fetchImpl: typeof fetch;
    env: (name: string) => string | undefined;
  },
  outbox: Outbox,
  message: string,
): Promise<boolean> {
  let status = "failed";
  try {
    const response = await input.fetchImpl(
      `${input.env("SUPABASE_URL")}/functions/v1/claude-notify`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${input.env("SUPABASE_SERVICE_ROLE_KEY")}`,
        },
        body: JSON.stringify({
          tenant_id: outbox.sendTenantId,
          chat_id: outbox.phone,
          message,
        }),
      },
    );
    const body: unknown = await response.json();
    if (isRecord(body) && body.sent === true) {
      return true;
    }
    status = MAY_HAVE_LEFT_STATUSES.includes(response.status)
      ? "delivery_unknown"
      : String(isRecord(body) ? body.status : response.status);
  } catch (error) {
    // The request may have reached the sender before it broke.
    status = "delivery_unknown";
    console.error(
      "[ad-account-watch] notify broke",
      error instanceof Error ? error.message : error,
    );
  }
  console.error("[ad-account-watch] message not confirmed", status);
  return MAY_HAVE_LEFT.includes(status);
}
