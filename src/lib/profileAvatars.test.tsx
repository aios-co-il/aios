import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  readSkinAvatars,
  resetSignedProfileImageCacheForTests,
  signProfileImage,
  validateAvatarFile,
} from "./profileAvatars";
import { getSessionSkin, setSessionSkin } from "./carmenSessionSkin";

const createSignedUrl = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({ createSignedUrl }),
    },
  },
}));

describe("profileAvatars", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    resetSignedProfileImageCacheForTests();
    createSignedUrl.mockResolvedValue({
      data: { signedUrl: "https://signed.example/a.png?token=1" },
      error: null,
    });
  });

  it("reuses a signed URL until near expiry", async () => {
    const path = "tenant-1/agent-avatars/skins/cfo/a.png";
    const first = await signProfileImage("tenant-1", path);
    const second = await signProfileImage("tenant-1", path);
    expect(first).toBe("https://signed.example/a.png?token=1");
    expect(second).toBe(first);
    expect(createSignedUrl).toHaveBeenCalledTimes(1);
  });

  it("reads per-skin avatars and ignores malformed entries", () => {
    expect(
      readSkinAvatars({
        visual_identity: { skins: { seo: { avatarPath: "t/a.png" }, bad: 3 } },
      }),
    ).toEqual({ seo: { avatarPath: "t/a.png" } });
    expect(readSkinAvatars(null)).toEqual({});
  });
  it("keeps the session skin per tenant, in memory only", () => {
    setSessionSkin("t1", "copy");
    expect(getSessionSkin("t1")).toBe("copy");
    expect(getSessionSkin("t2")).toBeNull();
    setSessionSkin("t1", null);
    expect(getSessionSkin("t1")).toBeNull();
  });
  it("validates avatar files", () => {
    const png = new File(["x"], "a.png", { type: "image/png" });
    expect(validateAvatarFile(png)).toBeNull();
    expect(
      validateAvatarFile(new File(["x"], "a.gif", { type: "image/gif" })),
    ).toBeTruthy();
  });
});
