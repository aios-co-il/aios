import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateLlmSettings } from "./updateLlmSettings";

type Filters = Record<string, string>;

// One stored row; `beforeWrite` runs between the read and the write, as another tab would.
const db = vi.hoisted(() => ({
  row: { settings: {} as Record<string, string>, updated_at: "1" },
  owned: true,
  beforeWrite: [] as Array<() => void>,
  writes: [] as Array<{ change: Record<string, unknown>; filters: Filters }>,
}));

vi.mock("@/integrations/supabase/client", () => {
  const filterable = <T extends object>(filters: Filters, end: T) => {
    const query = {
      ...end,
      eq: (column: string, value: string) => {
        filters[column] = value;
        return query;
      },
    };
    return query;
  };
  return {
    supabase: {
      from: () => ({
        select: () =>
          filterable(
            {},
            {
              single: () =>
                Promise.resolve({ data: { ...db.row }, error: null }),
            },
          ),
        update: (change: Record<string, unknown>) => {
          const filters: Filters = {};
          return filterable(filters, {
            select: () => {
              db.beforeWrite.shift()?.();
              db.writes.push({ change, filters });
              if (!db.owned || filters.updated_at !== db.row.updated_at) {
                return Promise.resolve({ data: [], error: null });
              }
              Object.assign(db.row, change, {
                updated_at: `${db.row.updated_at}+`,
              });
              return Promise.resolve({ data: [{ id: "llm-1" }], error: null });
            },
          });
        },
      }),
    },
  };
});

/** Another tab saves these settings. */
function savedElsewhere(settings: Record<string, string>) {
  return () => {
    db.row = {
      settings: { ...db.row.settings, ...settings },
      updated_at: `${db.row.updated_at}*`,
    };
  };
}

beforeEach(() => {
  db.row = { settings: { openai_api_key: "sk-1" }, updated_at: "1" };
  db.owned = true;
  db.beforeWrite = [];
  db.writes = [];
});

describe("updateLlmSettings", () => {
  it("changes the named field and keeps the rest, in the org's row only", async () => {
    await updateLlmSettings("t1", "llm-1", { speech_keys: "org" });
    expect(db.row.settings).toEqual({
      openai_api_key: "sk-1",
      speech_keys: "org",
    });
    expect(db.writes[0].filters).toEqual({
      id: "llm-1",
      tenant_id: "t1",
      updated_at: "1",
    });
  });

  it("keeps a key saved between its read and its write", async () => {
    db.beforeWrite = [savedElsewhere({ openai_api_key: "sk-2" })];
    await updateLlmSettings("t1", "llm-1", { speech_keys: "org" });
    expect(db.row.settings).toEqual({
      openai_api_key: "sk-2",
      speech_keys: "org",
    });
  });

  it("says so when the row belongs to someone else", async () => {
    db.owned = false;
    await expect(
      updateLlmSettings("t1", "llm-1", { speech_keys: "org" }),
    ).rejects.toThrow("רק מי ששמר את המפתחות");
    expect(db.writes).toHaveLength(1);
  });

  it("gives up when the row keeps changing", async () => {
    db.beforeWrite = ["a", "b", "c"].map((key) =>
      savedElsewhere({ google_api_key: key }),
    );
    await expect(
      updateLlmSettings("t1", "llm-1", { speech_keys: "org" }),
    ).rejects.toThrow("לנסות שוב");
  });
});
