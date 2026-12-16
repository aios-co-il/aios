import { assertEquals } from "jsr:@std/assert@1";
import { createBackfillHandler } from "./handler.ts";

Deno.test(
  "unauthenticated backfill never reaches tenant lookups or seeders",
  async () => {
    let runs = 0;
    const handler = createBackfillHandler(
      async () => {
        runs++;
        return new Response();
      },
      {
        authenticate: async () => null,
        isAdmin: async () => false,
      },
    );

    const response = await handler(
      new Request("https://test/backfill?tenant_id=other&module=messages"),
    );

    assertEquals(response.status, 401);
    assertEquals(runs, 0);
  },
);

Deno.test(
  "a signed-in non-admin cannot backfill another tenant or enumerate all tenants",
  async () => {
    let runs = 0;
    const handler = createBackfillHandler(
      async () => {
        runs++;
        return new Response();
      },
      {
        authenticate: async () => ({ kind: "user", userId: "member" }),
        isAdmin: async () => false,
      },
    );
    for (const query of ["?tenant_id=other&module=messages", ""]) {
      const response = await handler(
        new Request(`https://test/backfill${query}`),
      );

      assertEquals(response.status, 403);
    }
    assertEquals(runs, 0);
  },
);

for (const kind of ["user", "service"] as const) {
  Deno.test(
    `verified ${kind === "user" ? "super admin" : "service caller"} can run backfills`,
    async () => {
      let runs = 0;
      const handler = createBackfillHandler(
        async () => {
          runs++;
          return Response.json({ ok: true });
        },
        {
          authenticate: async () => ({
            kind,
            userId: kind === "user" ? "admin" : null,
          }),
          isAdmin: async () => true,
        },
      );

      const response = await handler(
        new Request("https://test/backfill?tenant_id=tenant"),
      );

      assertEquals(response.status, 200);
      assertEquals(runs, 1);
    },
  );
}

Deno.test(
  "a failed admin lookup fails closed without starting backfill",
  async () => {
    let runs = 0;
    const handler = createBackfillHandler(
      async () => {
        runs++;
        return new Response();
      },
      {
        authenticate: async () => ({ kind: "user", userId: "member" }),
        isAdmin: async () => {
          throw new Error("Lookup failed");
        },
      },
    );

    const response = await handler(
      new Request("https://test/backfill?tenant_id=other"),
    );

    assertEquals(response.status, 500);
    assertEquals(runs, 0);
  },
);
