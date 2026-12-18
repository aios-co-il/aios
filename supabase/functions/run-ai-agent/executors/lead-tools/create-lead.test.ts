import {
  assertEquals,
  assertObjectMatch,
  assertRejects,
} from "jsr:@std/assert@1";
import { leadToolRoute } from "../../tool-execution/lead-tool-route.ts";
import { executorClient } from "../executor-client.test-fixture.ts";

Deno.test(
  "lead creation rejects malformed contact names before database access",
  async () => {
    const fixture = executorClient([]);
    await assertRejects(
      async () => {
        await leadToolRoute(
          { company_name: "Acme", contact_name: { bad: true } },
          { ...fixture.context, name: "create_lead" },
        );
      },
      Error,
      "contact_name",
    );
    assertEquals(fixture.calls, []);
  },
);

Deno.test(
  "lead creation accepts omitted or null contact names and stores numeric names as text",
  async () => {
    for (const [args, expected] of [
      [{ company_name: "Acme" }, undefined],
      [{ company_name: "Acme", contact_name: null }, null],
      [{ company_name: "Acme", contact_name: 123 }, "123"],
    ] as const) {
      const fixture = executorClient([
        { id: "agency" },
        [{ stage_key: "new", label: "New" }],
        { id: "lead", company_name: "Acme", status: "new" },
      ]);
      await leadToolRoute(args, { ...fixture.context, name: "create_lead" });
      assertObjectMatch(fixture.calls[2].body as object, {
        company_name: "Acme",
        ...(expected === undefined ? {} : { contact_name: expected }),
      });
      assertEquals(
        Object.hasOwn(fixture.calls[2].body as object, "contact_name"),
        expected !== undefined,
      );
    }
  },
);

Deno.test(
  "lead creation rejects malformed company names before database access",
  async () => {
    const fixture = executorClient([
      { id: "agency" },
      [{ stage_key: "new", label: "New" }],
      { id: "lead", company_name: "Ada", status: "new" },
    ]);
    await assertRejects(
      async () => {
        await leadToolRoute(
          { company_name: { bad: true }, contact_name: "Ada" },
          { ...fixture.context, name: "create_lead" },
        );
      },
      Error,
      "company_name",
    );
    assertEquals(fixture.calls, []);
  },
);
