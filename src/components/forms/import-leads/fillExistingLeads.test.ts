/* eslint-disable @typescript-eslint/no-explicit-any -- loose fakes */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fillExistingLeads } from "./fillExistingLeads";

const calls: Array<any> = [];
let rows: Array<any> = [];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const ops: Array<any> = [];
      const b: any = {};
      for (const m of ["select", "in", "eq", "update"]) {
        b[m] = (...a: Array<any>) => (ops.push([m, ...a]), b);
      }
      b.then = (res: any) => {
        calls.push([table, ops]);
        const isRead = ops[0][0] === "select";
        return Promise.resolve({
          data: isRead ? rows : null,
          error: null,
        }).then(res);
      };
      return b;
    },
  },
}));

beforeEach(() => {
  calls.length = 0;
});

describe("fillExistingLeads", () => {
  it("fills only empty fields and never resets status, source or created_at", async () => {
    rows = [
      {
        id: "L1",
        status: "won",
        source: "facebook",
        created_at: "2026-01-01",
        notes: null,
        email: "",
      },
    ];
    await fillExistingLeads(
      [
        {
          lead: {},
          tags: [],
          updates: [],
          existingId: "L1",
          fromFile: {
            status: "closed",
            source: "website",
            created_at: "2026-12-12",
            notes: "n",
            email: "a@b.c",
          },
        },
      ],
      "t1",
    );
    expect(calls[0][1]).toEqual([
      ["select", "id, status, source, created_at, notes, email"],
      ["in", "id", ["L1"]],
      ["eq", "tenant_id", "t1"],
    ]);
    expect(calls[1][1]).toEqual([
      ["update", { notes: "n", email: "a@b.c" }],
      ["eq", "id", "L1"],
      ["eq", "tenant_id", "t1"],
    ]);
  });

  it("writes nothing when the lead has every field or is not in the tenant", async () => {
    rows = [{ id: "L1", notes: "kept" }];
    const u = { lead: {}, tags: [], updates: [], fromFile: { notes: "new" } };
    await fillExistingLeads(
      [
        { ...u, existingId: "L1" },
        { ...u, existingId: "L9" },
      ],
      "t1",
    );
    expect(calls).toHaveLength(1);
  });
});
