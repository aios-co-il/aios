// A small stateful database for run-sync-job's characterization test: the
// job, the tenant's ManyChat integration and its leads. Lead updates change
// what the next "one lead without a subscriber" read and the counts return,
// so the batch loop runs as it does against PostgREST.
import {
  counted,
  rest,
  type Call,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export type Lead = {
  id: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  company_name: string | null;
  manychat_subscriber_id: string | null;
};

export type World = {
  job: Record<string, unknown> | null;
  /** Statuses the job's status re-reads return, in order; then the job's own. */
  statusReads: Array<string>;
  integration: Record<string, unknown> | null;
  fieldSettings: Record<string, unknown> | null;
  leads: Array<Lead>;
};

/** Routes that read and change the world. */
export function dbRoutes(world: World): Array<Route> {
  return [
    rest("GET", "sync_jobs", (call: Call) => jobRead(world, call)),
    rest("PATCH", "sync_jobs", () => []),
    rest("GET", "tenant_integrations", (call: Call) =>
      call.url.includes("api_key")
        ? rows(world.integration)
        : rows(world.fieldSettings && { settings: world.fieldSettings }),
    ),
    rest("PATCH", "tenant_integrations", () => []),
    rest("GET", "leads", () =>
      world.leads
        .filter((l) => l.manychat_subscriber_id === null && l.phone !== null)
        .slice(0, 1)
        .map(({ manychat_subscriber_id: _, ...lead }) => lead),
    ),
    rest("HEAD", "leads", (call: Call) => counted(leadCount(world, call))()),
    rest("PATCH", "leads", (call: Call) => leadUpdate(world, call)),
  ];
}

/** The job row, or only its status for a status re-read. */
function jobRead(world: World, call: Call) {
  if (!world.job) {
    return [];
  }
  if (call.url.includes("select=status")) {
    const status = world.statusReads.shift() ?? world.job.status;
    return [{ status }];
  }
  return [world.job];
}

function rows(row: unknown) {
  return row ? [row] : [];
}

/** Remaining leads (no subscriber, with a phone) or SYNC_CONFLICT ones. */
function leadCount(world: World, call: Call): number {
  if (call.url.includes("SYNC_CONFLICT")) {
    return world.leads.filter(
      (l) => l.manychat_subscriber_id === "SYNC_CONFLICT",
    ).length;
  }
  return world.leads.filter(
    (l) => l.manychat_subscriber_id === null && l.phone !== null,
  ).length;
}

/** Sets a lead's subscriber id from the update body. */
function leadUpdate(world: World, call: Call) {
  const id = new URL(call.url).searchParams.get("id")?.replace(/^eq\./, "");
  const body = call.body as { manychat_subscriber_id?: string };
  for (const lead of world.leads) {
    if (lead.id === id) {
      lead.manychat_subscriber_id = body.manychat_subscriber_id ?? null;
    }
  }
  return [];
}
