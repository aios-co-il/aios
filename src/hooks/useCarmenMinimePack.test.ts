import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CLASSIC_MINIME_PACK,
  LILO_MINIME_PACK,
  ORG_MINIME_PACK_SETTING_KEY,
} from "../../supabase/functions/_shared/carmen/minime-packs";
import { saveCarmenMinimePack } from "./useCarmenMinimePack";

const { from } = vi.hoisted(() => ({ from: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));

function upsertChain(result: { data: unknown; error: unknown }) {
  const promise = Promise.resolve(result);
  const chain = {
    upsert: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn(() => promise),
  };
  return chain;
}

describe("saveCarmenMinimePack", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("upserts classic instead of deleting tenant_settings", async () => {
    const chain = upsertChain({ data: { tenant_id: "tenant-1" }, error: null });
    from.mockReturnValue(chain);

    await saveCarmenMinimePack("tenant-1", CLASSIC_MINIME_PACK);

    expect(from).toHaveBeenCalledWith("tenant_settings");
    expect(chain.upsert).toHaveBeenCalledWith(
      {
        tenant_id: "tenant-1",
        setting_key: ORG_MINIME_PACK_SETTING_KEY,
        setting_value: { pack: CLASSIC_MINIME_PACK },
      },
      { onConflict: "tenant_id,setting_key" },
    );
  });

  it("upserts לילו and throws when no row is written", async () => {
    const chain = upsertChain({ data: null, error: null });
    from.mockReturnValue(chain);

    await expect(
      saveCarmenMinimePack("tenant-1", LILO_MINIME_PACK),
    ).rejects.toThrow(/לא עדכנה/);
  });

  it("surfaces Supabase errors", async () => {
    const chain = upsertChain({
      data: null,
      error: { message: "permission denied" },
    });
    from.mockReturnValue(chain);

    await expect(
      saveCarmenMinimePack("tenant-1", LILO_MINIME_PACK),
    ).rejects.toThrow("permission denied");
  });
});
