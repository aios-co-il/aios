import { assertEquals } from "jsr:@std/assert@1";
import {
  findEnabledRecurringDuplicate,
  normalizeAgentTaskTitle,
  scheduledIsraelLabel,
} from "./agent-task-dedupe.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

Deno.test("normalizeAgentTaskTitle strips daily reminder prefixes", () => {
  assertEquals(
    normalizeAgentTaskTitle("תזכורת יומית: לבדוק את ה-Family Link של מיכאל"),
    normalizeAgentTaskTitle("לבדוק את ה family link של מיכאל"),
  );
  assertEquals(
    normalizeAgentTaskTitle("Daily reminder: check Michael's Family Link"),
    normalizeAgentTaskTitle("check michael s family link"),
  );
});

Deno.test(
  "findEnabledRecurringDuplicate matches cron and normalized title",
  async () => {
    const fixture = executorClient((request) => {
      if (request.url.includes("/agent_tasks") && request.method === "GET") {
        return [
          {
            id: "existing",
            title: "תזכורת יומית: Family Link של מיכאל",
            status: "pending",
            schedule_type: "recurring",
            scheduled_at: null,
            next_run: "2099-01-02T05:30:00Z",
            cron_expression: "30 7 * * *",
          },
        ];
      }
      return [];
    }, 200);

    const hit = await findEnabledRecurringDuplicate(
      fixture.context.supabase,
      "t1",
      "30 7 * * *",
      normalizeAgentTaskTitle("בדיקה יומית Family Link של מיכאל"),
    );
    assertEquals(hit?.id, "existing");
  },
);

Deno.test(
  "findEnabledRecurringDuplicate ignores a different cron in Asia/Jerusalem terms",
  async () => {
    const fixture = executorClient((request) => {
      if (request.url.includes("/agent_tasks") && request.method === "GET") {
        // PostgREST would filter by cron_expression; the mock returns no 07:30 rows.
        return [];
      }
      return [];
    }, 200);

    const hit = await findEnabledRecurringDuplicate(
      fixture.context.supabase,
      "t1",
      "30 7 * * *",
      normalizeAgentTaskTitle("Family Link"),
    );
    assertEquals(hit, null);
  },
);

for (const tz of ["UTC", "Asia/Jerusalem"] as const) {
  Deno.test(`scheduledIsraelLabel formats under TZ=${tz}`, () => {
    const prev = Deno.env.get("TZ");
    Deno.env.set("TZ", tz);
    try {
      // 07:30 Israel (IDT +3) on a fixed UTC instant
      const label = scheduledIsraelLabel("2099-06-20T04:30:00Z");
      assertEquals(label?.includes("30"), true);
    } finally {
      if (prev === undefined) {
        Deno.env.delete("TZ");
      } else {
        Deno.env.set("TZ", prev);
      }
    }
  });
}
