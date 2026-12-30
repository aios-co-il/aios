/** Budget changes of a Meta ad account, from its activity history (read only). */
import { asRecord } from "../../../_shared/reconcile/json.ts";
import {
  graphUrl,
  metaGetPaged,
  type MetaRequestOptions,
} from "../../../_shared/reconcile/meta-api.ts";
import type { BudgetEvent } from "./types.ts";

/** One entry of `/act_<id>/activities`. */
export type MetaActivity = {
  event_time?: string;
  actor_id?: string | number;
  actor_name?: string;
  application_name?: string;
  object_id?: string | number;
  object_name?: string;
  /** JSON text; a budget change holds payment amounts in minor units. */
  extra_data?: string;
};

const FIELDS =
  "event_time,actor_id,actor_name,application_name,object_id,object_name,extra_data";

const PAGE_SIZE = 100;
const MAX_PAGES = 10;

/** The actor id Meta gives its own automatic changes. */
const META_SYSTEM_ACTOR = "0";

/** The account's budget changes since `since`, any order. */
export async function readMetaBudgetEvents(
  accountPath: string,
  token: string,
  since: Date,
  opts: MetaRequestOptions,
): Promise<Array<BudgetEvent>> {
  const url = graphUrl(
    `${accountPath}/activities`,
    {
      fields: FIELDS,
      category: "BUDGET",
      add_children: "true",
      since: String(Math.floor(since.getTime() / 1000)),
      limit: String(PAGE_SIZE),
    },
    token,
  );
  const rows = await metaGetPaged<MetaActivity>(url, {
    ...opts,
    maxPages: MAX_PAGES,
  });
  return rows.flatMap((row) => metaBudgetEvent(row) ?? []);
}

/** An activity entry as a budget change; null for billing and other entries of the category. */
export function metaBudgetEvent(row: MetaActivity): BudgetEvent | null {
  const extra = parseExtra(row.extra_data);
  const before = asRecord(extra.old_value);
  const after = asRecord(extra.new_value);
  const at = Date.parse(row.event_time ?? "");
  const from = amount(before.old_value);
  const to = amount(after.new_value);
  if (from === null || to === null || Number.isNaN(at) || !row.object_id) {
    if (extra.old_value !== undefined) {
      console.warn(
        `[budget] unreadable Meta budget change: ${row.extra_data?.slice(0, 200)}`,
      );
    }
    return null;
  }
  const currency = String(after.currency || before.currency || "");
  const unit = minorUnits(currency);
  const actorId = String(row.actor_id ?? META_SYSTEM_ACTOR);
  return {
    objectId: String(row.object_id),
    objectName: row.object_name || String(row.object_id),
    loggedIds: [String(row.object_id)],
    at: new Date(at).toISOString(),
    from: from / unit,
    to: to / unit,
    currency,
    lifetime: /lifetime|total/i.test(String(after.additional_value ?? "")),
    actorKey: actorId === META_SYSTEM_ACTOR ? null : `meta:${actorId}`,
    actorName: row.actor_name || null,
    via: row.application_name || null,
  };
}

/** extra_data as an object; empty when it is missing or not JSON. */
function parseExtra(raw: string | undefined): Record<string, unknown> {
  try {
    return asRecord(JSON.parse(raw ?? "{}"));
  } catch {
    return {};
  }
}

/** A payment amount, or null when the entry has none. */
function amount(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") {
    return null;
  }
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

/** How many minor units one unit of `currency` has: 100 for most, 1 for yen. */
function minorUnits(currency: string): number {
  if (!/^[A-Z]{3}$/.test(currency)) {
    return 100;
  }
  const { maximumFractionDigits } = new Intl.NumberFormat("en", {
    style: "currency",
    currency,
  }).resolvedOptions();
  return maximumFractionDigits === 0 ? 1 : 100;
}
