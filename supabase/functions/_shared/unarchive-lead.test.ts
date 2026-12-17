import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { unarchiveExistingLead } from "./unarchive-lead.ts";

function makeStagesClient(activeKeys: ReadonlyArray<string>) {
  function selectChain(filters: Record<string, unknown> = {}) {
    return {
      eq: (col: string, val: string | boolean) =>
        selectChain({ ...filters, [col]: val }),
      order: () => ({
        limit: () => ({
          maybeSingle: async () => ({
            data: activeKeys[0] ? { stage_key: activeKeys[0] } : null,
            error: null,
          }),
        }),
      }),
      maybeSingle: async () => {
        const stageKey = filters.stage_key as string | undefined;
        if (
          filters.is_active === true &&
          stageKey &&
          activeKeys.includes(stageKey)
        ) {
          return { data: { stage_key: stageKey }, error: null };
        }
        return { data: null, error: null };
      },
    };
  }

  return {
    from: (table: string) => {
      assertEquals(table, "lead_pipeline_stages");
      return { select: () => selectChain() };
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
