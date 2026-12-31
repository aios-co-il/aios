// Characterization of write-window: filter strings and confirmEmptyPlan outcomes
// on fixed inputs. The digest was taken before write-window split into topic
// files under write-window/.
import { assertEquals } from "jsr:@std/assert@1";

import { planLevelWrite } from "./level-plan.ts";
import {
  asSyncDbClient,
  confirmEmptyPlan,
  replacedLevelRecordsFilter,
} from "./write-window.ts";
import { ADS_LEVELS } from "./levels.ts";
import { fakeClient, createFakeDb } from "./tests/fake-postgrest.ts";

const DIGEST =
  "6c52fbac1e8073e816346920e9c737f2d915f35adbe1f197e099139e63dc9b70";

const WINDOW = { startDate: "2026-10-24", endDate: "2026-10-26" };
const TABLE = "table-1";

async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function capture(): Promise<string> {
  const lines: Array<string> = [];
  lines.push(
    replacedLevelRecordsFilter(WINDOW.startDate, WINDOW.endDate, ADS_LEVELS),
  );
  lines.push(
    replacedLevelRecordsFilter(WINDOW.startDate, WINDOW.endDate, ["campaign"]),
  );
  lines.push(
    replacedLevelRecordsFilter(WINDOW.startDate, WINDOW.endDate, [
      "adset",
      "ad",
    ]),
  );

  const emptyPlan = planLevelWrite({
    levelCounts: { campaign: 0, adset: 0, ad: 0 },
    levelErrors: {},
  });
  const clientNoRows = asSyncDbClient(
    fakeClient(createFakeDb({ crm_records: [] })),
  );
  const clientWithRow = asSyncDbClient(
    fakeClient(
      createFakeDb({
        crm_records: [
          {
            id: "r1",
            table_id: TABLE,
            data: { date: "2026-10-25", entity_level: "campaign" },
          },
        ],
      }),
    ),
  );
  lines.push(
    JSON.stringify(
      await confirmEmptyPlan(clientNoRows, {
        tableId: TABLE,
        window: WINDOW,
        plan: emptyPlan,
      }),
    ),
  );
  lines.push(
    JSON.stringify(
      await confirmEmptyPlan(clientWithRow, {
        tableId: TABLE,
        window: WINDOW,
        plan: emptyPlan,
      }),
    ),
  );

  const dbFail = createFakeDb({ crm_records: [] });
  dbFail.failures["crm_records:select"] = "connection reset";
  lines.push(
    JSON.stringify(
      await confirmEmptyPlan(asSyncDbClient(fakeClient(dbFail)), {
        tableId: TABLE,
        window: WINDOW,
        plan: emptyPlan,
      }),
    ),
  );

  return lines.join("\n");
}

Deno.test("write-window characterization digest", async () => {
  const text = await capture();
  assertEquals(await sha256(text), DIGEST);
});
