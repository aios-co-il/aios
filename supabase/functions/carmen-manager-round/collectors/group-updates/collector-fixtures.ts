/** A run's context and fake sources over one busy group, for the collector's tests. */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database, Json } from "../../../_shared/database.types.ts";
import { resolveManagerSettings } from "../../../_shared/manager-round/settings.ts";
import { RoundBudget } from "../../budget.ts";
import { history, message, STAFF_KEY } from "./group-fixtures.ts";
import type { CollectorContext } from "../types.ts";
import type { CardEntry } from "./card-entries.ts";
import type { LiveDraft } from "./live-drafts.ts";
import type { GroupHistory } from "./messages.ts";
import type { GroupLines, GroupUpdateSources } from "./sources.ts";

const now = new Date("2026-11-01T17:37:00Z");
export const LINES = { green: ["owner-line"], carmen: ["carmen-line"] };
export const READ_LINES = ["owner-line", "carmen-line"];
export const floor = "2026-10-30T17:37:00Z";
export const busy = history([
  message("m1", "2026-11-01T08:00:00Z", "מאשר את התקציב של 4000 שח"),
  message("m2", "2026-11-01T08:05:00Z", "תודה", { key: STAFF_KEY }),
  message("m3", "2026-11-01T09:00:00Z", "אפשר להעלות את המבצע החדש?"),
  message("m4", "2026-11-01T09:30:00Z", "עולה מחר בבוקר", { key: STAFF_KEY }),
]);

export const ANSWER = {
  material: true,
  update_text: "הלקוח קבע תקציב של 4,000 ₪",
  items: [{ type: "client_decision", text: "תקציב של 4,000 ₪" }],
};

/** A scheduled run's context at `now` (or a fixture run with `fixtures`). */
export function ctx(
  watermark: Json | null,
  fixtures: Json | null = null,
): CollectorContext {
  return {
    tenantId: "t1",
    settings: resolveManagerSettings(null),
    loadRules: () => Promise.resolve(null),
    now,
    since: new Date("2026-10-31T17:37:00Z"),
    watermark,
    budget: RoundBudget.create(60_000, 10),
    clientIds: null,
    db: createClient<Database>("http://localhost:54321", "test-key"),
    fixtures,
    dryRun: false,
  };
}

/**
 * Fake sources over these histories, card entries and live drafts; the model
 * gives `answer` and each history read is recorded.
 */
export function sources(
  histories: Array<GroupHistory>,
  entries: Array<CardEntry> = [],
  drafts: Array<LiveDraft> = [],
  answer: string | null = JSON.stringify(ANSWER),
) {
  const asked: Array<{ since: Date; lines: GroupLines }> = [];
  const fake: GroupUpdateSources = {
    lines: () => Promise.resolve(LINES),
    histories: (since, lines) => {
      asked.push({ since, lines });
      return Promise.resolve(histories);
    },
    staff: () =>
      Promise.resolve({
        keys: new Map([[STAFF_KEY, null]]),
        personTenants: new Map(),
        tenantsOf: new Map(),
      }),
    cardEntries: () => Promise.resolve(entries),
    liveDrafts: () => Promise.resolve(drafts),
    summarize: {
      ask: () => Promise.resolve({ text: answer, costUsd: 0.001 }),
    },
  };
  return { fake, asked };
}
