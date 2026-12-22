import { beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke } },
}));

import {
  PERSONA_SKIN_COUNT,
  requestPersonaSkins,
  skinsArriving,
} from "./personaPictures";

const skins = (prefix: string, count = PERSONA_SKIN_COUNT) =>
  Object.fromEntries(
    Array.from({ length: count }, (_, i) => [`r${i}`, `${prefix}${i}.png`]),
  );

describe("skinsArriving", () => {
  beforeEach(() => invoke.mockResolvedValue({ data: {}, error: null }));

  it("keeps reading during a remake until every old skin is replaced", async () => {
    const before = skins("old", PERSONA_SKIN_COUNT - 1);
    await requestPersonaSkins("t1", "p1", before);
    // The first batch fills the missing role but old skins remain.
    const early = { ...before, [`r${PERSONA_SKIN_COUNT - 1}`]: "new.png" };
    expect(skinsArriving([{ rowId: "p1", skinPaths: early }])).toBe(true);
    expect(skinsArriving([{ rowId: "p1", skinPaths: skins("new") }])).toBe(
      false,
    );
  });

  it("does not read for a character this browser did not ask about", () => {
    expect(skinsArriving([{ rowId: "p2", skinPaths: {} }])).toBe(false);
  });
});
