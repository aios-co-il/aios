import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  readSkinAvatars,
  resetSignedProfileImageCacheForTests,
  SIGNED_PROFILE_IMAGE_STALE_MS,
  SIGNED_PROFILE_URL_TTL_SEC,
  signProfileImage,
  signedProfileImageQueryOptions,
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

  it("re-signs after TTL minus safety buffer elapses", async () => {
    vi.useFakeTimers();
    const path = "tenant-1/agent-avatars/main/a.png";
    createSignedUrl
      .mockResolvedValueOnce({
        data: { signedUrl: "https://signed.example/v1" },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { signedUrl: "https://signed.example/v2" },
        error: null,
      });
    const first = await signProfileImage("tenant-1", path);
    expect(first).toBe("https://signed.example/v1");
    vi.advanceTimersByTime(SIGNED_PROFILE_URL_TTL_SEC * 1000 - 60_000);
    const second = await signProfileImage("tenant-1", path);
    expect(second).toBe("https://signed.example/v2");
    expect(createSignedUrl).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it("deduplicates concurrent cache misses for the same tenant and path", async () => {
    const path = "tenant-1/agent-avatars/skins/cfo/a.png";
    let resolveSign!: (value: {
      data: { signedUrl: string };
      error: null;
    }) => void;
    createSignedUrl.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSign = resolve;
        }),
    );
    const p1 = signProfileImage("tenant-1", path);
    const p2 = signProfileImage("tenant-1", path);
    resolveSign({
      data: { signedUrl: "https://signed.example/once" },
      error: null,
    });
    const [a, b] = await Promise.all([p1, p2]);
    expect(a).toBe("https://signed.example/once");
    expect(b).toBe(a);
    expect(createSignedUrl).toHaveBeenCalledTimes(1);
  });

  it("returns null for an empty tenant id without calling storage", async () => {
    expect(
      await signProfileImage("", "tenant-1/agent-avatars/main/a.png"),
    ).toBeNull();
    expect(createSignedUrl).not.toHaveBeenCalled();
  });

  it("caches missing storage objects to avoid repeat sign attempts", async () => {
    const path = "tenant-1/agent-avatars/skins/gone/a.png";
    createSignedUrl.mockResolvedValue({
      data: null,
      error: { message: "Object not found" },
    });
    expect(await signProfileImage("tenant-1", path)).toBeNull();
    expect(await signProfileImage("tenant-1", path)).toBeNull();
    expect(createSignedUrl).toHaveBeenCalledTimes(1);
  });

  it("keeps signed URLs scoped per tenant", async () => {
    const path = "shared-looking/agent-avatars/x.png";
    expect(await signProfileImage("tenant-1", path)).toBeNull();
    expect(createSignedUrl).not.toHaveBeenCalled();
    const t1Path = "tenant-1/agent-avatars/main/a.png";
    const t2Path = "tenant-2/agent-avatars/main/a.png";
    createSignedUrl
      .mockResolvedValueOnce({
        data: { signedUrl: "https://signed.example/t1" },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { signedUrl: "https://signed.example/t2" },
        error: null,
      });
    expect(await signProfileImage("tenant-1", t1Path)).toBe(
      "https://signed.example/t1",
    );
    expect(await signProfileImage("tenant-2", t2Path)).toBe(
      "https://signed.example/t2",
    );
  });

  it("rejects path traversal in client paths", async () => {
    expect(
      await signProfileImage(
        "tenant-1",
        "tenant-1/agent-avatars/../other/secret.png",
      ),
    ).toBeNull();
    expect(createSignedUrl).not.toHaveBeenCalled();
  });

  it("recovers after a failed sign when storage succeeds on retry", async () => {
    const path = "tenant-1/agent-avatars/main/a.png";
    createSignedUrl
      .mockResolvedValueOnce({ data: null, error: { message: "down" } })
      .mockResolvedValueOnce({
        data: { signedUrl: "https://signed.example/recovered" },
        error: null,
      });
    await expect(signProfileImage("tenant-1", path)).rejects.toBeTruthy();
    expect(await signProfileImage("tenant-1", path)).toBe(
      "https://signed.example/recovered",
    );
  });

  it("exposes query timing aligned with signed URL TTL", () => {
    expect(signedProfileImageQueryOptions()).toEqual({
      staleTime: SIGNED_PROFILE_IMAGE_STALE_MS,
      refetchInterval: SIGNED_PROFILE_IMAGE_STALE_MS,
      refetchIntervalInBackground: false,
    });
    expect(SIGNED_PROFILE_IMAGE_STALE_MS).toBeLessThan(
      SIGNED_PROFILE_URL_TTL_SEC * 1000,
    );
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
