import { assertEquals } from "jsr:@std/assert@1";
import { executeListMarketingWorkItems } from "./list-marketing-work-items.ts";
import { executeGetMarketingWorkItem } from "./get-marketing-work-item.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

const item = {
  id: "item",
  title: "Weekly post",
  status: "draft",
  target_channel: "facebook",
  client_id: "c1",
  pipeline_id: null,
  current_stage_id: null,
  payload: { department: "copy" },
  updated_at: "2026-12-11T00:00:00Z",
};

Deno.test(
  "list reads client names apart, since work items have no clients foreign key",
  async () => {
    const fixture = executorClient([
      [item, { ...item, id: "general", client_id: null }],
      [{ id: "c1", name: "Bilbi" }],
    ]);
    const result = await executeListMarketingWorkItems({}, fixture.context);

    const itemsQuery = new URL(fixture.calls[0].url).searchParams;
    assertEquals(itemsQuery.get("select")?.includes("clients("), false);
    const clientsQuery = new URL(fixture.calls[1].url).searchParams;
    assertEquals(clientsQuery.get("tenant_id"), "eq.t1");
    assertEquals(clientsQuery.get("id"), "in.(c1)");
    assertEquals(
      result.items.map((it) => it.client_name),
      ["Bilbi", null],
    );
  },
);

Deno.test(
  "list skips the clients query when no item has a client",
  async () => {
    const fixture = executorClient([[{ ...item, client_id: null }]]);
    const result = await executeListMarketingWorkItems({}, fixture.context);
    assertEquals(fixture.calls.length, 1);
    assertEquals(result.items[0].client_name, null);
  },
);

Deno.test("get returns the client name without embedding clients", async () => {
  const fixture = executorClient([
    { ...item, links: {}, scheduled_date: null, created_at: item.updated_at },
    [{ id: "c1", name: "Bilbi" }],
  ]);
  const result = await executeGetMarketingWorkItem(
    { item_id: "item" },
    fixture.context,
  );
  const itemQuery = new URL(fixture.calls[0].url).searchParams;
  assertEquals(itemQuery.get("select")?.includes("clients("), false);
  assertEquals("item" in result ? result.item?.client_name : null, "Bilbi");
});
