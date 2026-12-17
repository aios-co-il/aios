import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { unarchiveExistingLead } from "./unarchive-lead.ts";

function makeStagesClient(activeKeys: ReadonlyArray<string>) {
  const chain = {
    eq: (_col: string, val: string | boolean) => {
      if (val === true) {
        return chain;
      }
      if (typeof val === "string" && activeKeys.includes(val)) {
        return {
          maybeSingle: async () => ({ data: { stage_key: val }, error: null }),
        };
      }
      return {
        maybeSingle: async () => ({ data: null, error: null }),
        order: () => ({
          limit: () => ({
            maybeSingle: async () => ({
              data: activeKeys[0] ? { stage_key: activeKeys[0] } : null,
              error: null,
            }),
          }),
        }),
      };
    },
    order: () => ({
      limit: () => ({
        maybeSingle: async () => ({
          data: activeKeys[0] ? { stage_key: activeKeys[0] } : null,
          error: null,
        }),
      }),
    }),
  };

  return {
    from: (table: string) => {
      assertEquals(table, "lead_pipeline_stages");
      return {
        select: () => chain,
      };
    },
  };
}

Deno.test(
  "unarchiveExistingLead restores archived rows and repairs invalid status",
  async () => {
    const archived: Record<string, unknown> = { notes: "x" };
    const supabase = makeStagesClient(["new"]);

    assertStrictEquals(
      await unarchiveExistingLead(
        supabase as never,
        "tenant-1",
        { archived_at: "2026-08-25T00:00:00Z", status: "deleted_stage" },
        archived,
      ),
      true,
    );
    assertEquals(archived.archived_at, null);
    assertEquals(archived.archived_by, null);
    assertEquals(archived.status, "new");

    const live: Record<string, unknown> = {};
    assertStrictEquals(
      await unarchiveExistingLead(
        supabase as never,
        "tenant-1",
        { archived_at: null },
        live,
      ),
      false,
    );
    assertStrictEquals(
      await unarchiveExistingLead(supabase as never, "tenant-1", null, live),
      false,
    );
  },
);
