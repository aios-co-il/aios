import { beforeEach, describe, expect, it, vi } from "vitest";
import { savePersona } from "./personaQueries";
import type { CarmenPersona } from "./carmenPersonas";
import { initialDraft } from "./personaDraft";

const state = vi.hoisted(() => ({
  writes: [] as Array<Record<string, unknown>>,
  requestSkins: vi.fn(() => Promise.resolve()),
}));

vi.mock("@/integrations/supabase/client", () => {
  const chain = {
    update: (row: Record<string, unknown>) => {
      state.writes.push(row);
      return chain;
    },
    insert: (row: Record<string, unknown>) => {
      state.writes.push(row);
      return chain;
    },
    eq: () => chain,
    select: () => chain,
    single: () => Promise.resolve({ data: { id: "row-1" }, error: null }),
  };
  return { supabase: { from: () => chain } };
});

vi.mock("./personaPictures", () => ({
  requestPersonaSkins: state.requestSkins,
}));

const PICTURE = "t1/agent-avatars/personas/drafts/a.png";
const saved = {
  ...initialDraft(null),
  displayName: "נובה",
  look: "character",
  key: "row-1",
  builtinKey: null,
  rowId: "row-1",
  ownerUserId: "u1",
  orgRowId: null,
  imagePath: PICTURE,
  skinPaths: {},
} as CarmenPersona;

beforeEach(() => {
  state.writes = [];
  state.requestSkins.mockClear();
});

describe("savePersona with a picture", () => {
  it("stores a new character's picture and asks for its skins", async () => {
    const draft = {
      ...initialDraft(null),
      displayName: "נובה",
      imagePath: PICTURE,
    };
    await savePersona("t1", "u1", { persona: null, draft, forOrg: false });
    expect(state.writes[0]).toMatchObject({
      image_path: PICTURE,
      skin_paths: {},
    });
    expect(state.requestSkins).toHaveBeenCalledWith("t1", "row-1");
  });

  it("does not make the skins again when the picture did not change", async () => {
    await savePersona("t1", "u1", {
      persona: saved,
      // The editor sends no picture when the opened one was kept.
      draft: { ...initialDraft(saved), imagePath: undefined },
      forOrg: false,
    });
    expect(state.requestSkins).not.toHaveBeenCalled();
  });
});
