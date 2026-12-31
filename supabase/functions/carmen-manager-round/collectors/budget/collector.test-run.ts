import { createBudgetCollector } from "./collector.ts";
import {
  EARLIER,
  type World,
  change,
  contextOf,
  databaseOf,
  platformsOf,
} from "./collector.test-fixture.ts";

/** One run over `world`. */
export async function run(
  world: World,
  extra: Partial<CollectorContext> = {},
  rules: Json | null = null,
) {
  const { db, calls } = databaseOf(world);
  const { fetch, urls } = platformsOf(world);
  const collector = createBudgetCollector({
    fetch,
    googleEnv: () => ({
      developerToken: "dev",
      clientId: "id",
      clientSecret: "secret",
    }),
  });
  const result = await collector.collect(contextOf(db, extra, rules));
  return { result, calls, urls };
}

/** Meta answers: the earlier work plus today's changes in the first account. */
export function today(
  ...changes: Array<ReturnType<typeof change>>
): World["meta"] {
  return { ...EARLIER, act_1: [...EARLIER.act_1, ...changes] };
}

export const AT = "2026-12-14T08:00:00+0000";
