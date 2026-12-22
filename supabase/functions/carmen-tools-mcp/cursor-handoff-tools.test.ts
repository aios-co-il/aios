import {
  assertEquals,
  assertRejects,
  assertStringIncludes,
} from "jsr:@std/assert@1";

import { callCursorHandoffTool } from "./cursor-handoff-tools.ts";
import {
  HANDOFF_ID,
  makeHarness,
  makeSampleHandoff,
  TENANT_A,
  TENANT_B,
} from "./cursor-handoff-tools.test-fixture.ts";

Deno.test(
  "cursor_launch: launches agent with reply footer and records handoff",
  async () => {
    const { deps, inserted, launchedPrompts } = makeHarness({
      routes: {
        [`${TENANT_A}:session_abc123`]: {
          routeId: "route-1",
          label: "CTO",
          conversationId: "conv-1",
        },
      },
    });

    const res = await callCursorHandoffTool(
      "cursor_launch",
      {
        task: "Implement feature X",
        reply_session: "session_abc123",
        name: "FeatureBot",
      },
      TENANT_A,
      deps,
    );

    assertEquals(res.handoff_id, HANDOFF_ID);
    assertEquals(res.cursor_agent_id, "bc-launched-1");
    assertEquals(res.starting_ref, "develop");
    assertEquals(inserted.length, 1);
    assertEquals(inserted[0].tenantId, TENANT_A);
    assertEquals(launchedPrompts.length, 1);
    assertStringIncludes(launchedPrompts[0].promptText, HANDOFF_ID);
    assertStringIncludes(
      launchedPrompts[0].promptText,
      "when you finish or need an answer, call reply_to_claude_thread(handoff_id, text)",
    );
  },
);

Deno.test("cursor_launch: refuses inactive or other-tenant route", async () => {
  const { deps, launchedPrompts } = makeHarness({
    routes: {
      [`${TENANT_B}:session_other1`]: {
        routeId: "route-b",
        label: "OtherTenant",
        conversationId: "conv-b",
      },
    },
  });

  await assertRejects(
    () =>
      callCursorHandoffTool(
        "cursor_launch",
        { task: "Do work", reply_session: "session_other1" },
        TENANT_A,
        deps,
      ),
    Error,
    "not an active chat route for this tenant",
  );
  assertEquals(launchedPrompts.length, 0);
});

Deno.test(
  "cursor_launch: enforces 30 launches/hour/tenant rate limit",
  async () => {
    const { deps, launchedPrompts } = makeHarness({
      routes: {
        [`${TENANT_A}:session_abc123`]: {
          routeId: "route-1",
          label: "CTO",
          conversationId: "conv-1",
        },
      },
      recentCount: 30,
    });

    await assertRejects(
      () =>
        callCursorHandoffTool(
          "cursor_launch",
          { task: "31st launch", reply_session: "session_abc123" },
          TENANT_A,
          deps,
        ),
      Error,
      "Rate limit reached",
    );
    assertEquals(launchedPrompts.length, 0);
  },
);

Deno.test("cursor_status: refuses tenant mismatch", async () => {
  const { deps } = makeHarness({ handoffs: [makeSampleHandoff()] });

  await assertRejects(
    () =>
      callCursorHandoffTool(
        "cursor_status",
        { handoff_id: HANDOFF_ID },
        TENANT_B,
        deps,
      ),
    Error,
    "Handoff not found for tenant",
  );
});

Deno.test(
  "cursor_status: returns live status and updates snapshot",
  async () => {
    const { deps, snapshots } = makeHarness({
      handoffs: [makeSampleHandoff()],
    });

    const res = await callCursorHandoffTool(
      "cursor_status",
      { handoff_id: HANDOFF_ID },
      TENANT_A,
      deps,
    );

    assertEquals(res.status, "FINISHED");
    assertEquals(res.branch, "cursor/cursor-two-way-pipe");
    assertEquals(res.pr_url, "https://github.com/aios-co-il/aios/pull/2300");
    assertEquals(res.summary, "All tests green");
    assertEquals(snapshots.length, 1);
    assertEquals(snapshots[0].tenantId, TENANT_A);
  },
);

Deno.test(
  "cursor_message: refuses tenant mismatch and handles busy/gone",
  async () => {
    const baseRow = makeSampleHandoff();

    const mismatch = makeHarness({ handoffs: [baseRow] });
    await assertRejects(
      () =>
        callCursorHandoffTool(
          "cursor_message",
          { handoff_id: HANDOFF_ID, text: "Ping" },
          TENANT_B,
          mismatch.deps,
        ),
      Error,
      "Handoff not found for tenant",
    );

    const busy = makeHarness({ handoffs: [baseRow], followUpKind: "busy" });
    const busyRes = await callCursorHandoffTool(
      "cursor_message",
      { handoff_id: HANDOFF_ID, text: "Ping" },
      TENANT_A,
      busy.deps,
    );
    assertEquals(busyRes.ok, false);
    assertEquals(busyRes.kind, "busy");

    const gone = makeHarness({ handoffs: [baseRow], followUpKind: "gone" });
    const goneRes = await callCursorHandoffTool(
      "cursor_message",
      { handoff_id: HANDOFF_ID, text: "Ping" },
      TENANT_A,
      gone.deps,
    );
    assertEquals(goneRes.ok, false);
    assertEquals(goneRes.kind, "gone");
  },
);
