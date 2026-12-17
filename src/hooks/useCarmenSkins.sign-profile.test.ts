import { beforeEach, describe, expect, it, vi } from "vitest";
import { signCarmenSkinAvatarForOptions } from "./useCarmenSkins";
import { resetSignedProfileImageCacheForTests } from "@/lib/profileAvatars";

const createSignedUrl = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({ createSignedUrl }),
    },
  },
}));

describe("signCarmenSkinAvatarForOptions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetSignedProfileImageCacheForTests();
  });

  it("returns URLs for healthy skins when another skin's sign throws", async () => {
    const goodPath = "tenant-1/agent-avatars/skins/seo/a.png";
    const badPath = "tenant-1/agent-avatars/skins/cfo/b.png";
    createSignedUrl.mockImplementation(async (path: string) => {
      if (path === badPath) {
        return { data: null, error: { message: "storage down" } };
      }
      return {
        data: { signedUrl: `https://signed.example/${path}` },
        error: null,
      };
    });

    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const [good, bad] = await Promise.all([
      signCarmenSkinAvatarForOptions("tenant-1", "seo", goodPath),
      signCarmenSkinAvatarForOptions("tenant-1", "cfo", badPath),
    ]);
    expect(good).toBe(`https://signed.example/${goodPath}`);
    expect(bad).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      "Carmen skin avatar sign failed",
      expect.objectContaining({ slug: "cfo" }),
    );
    warn.mockRestore();
  });

  it("treats a skin as having no upload when signing failed", async () => {
    const path = "tenant-1/agent-avatars/skins/cfo/b.png";
    createSignedUrl.mockResolvedValue({
      data: null,
      error: { message: "storage down" },
    });
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const signedUrl = await signCarmenSkinAvatarForOptions(
      "tenant-1",
      "cfo",
      path,
    );
    expect(signedUrl).toBeUndefined();
    expect(!!signedUrl).toBe(false);
  });
});
