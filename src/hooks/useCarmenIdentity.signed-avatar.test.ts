import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  resetSignedProfileImageCacheForTests,
  signProfileImage,
  signedProfileImageQueryOptions,
  SIGNED_PROFILE_IMAGE_STALE_MS,
} from "@/lib/profileAvatars";

const createSignedUrl = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({ createSignedUrl }),
    },
  },
}));

const mainPath = "tenant-1/agent-avatars/main/portrait.png";

describe("carmen-main-avatar-signed query wiring", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    resetSignedProfileImageCacheForTests();
    let token = 0;
    createSignedUrl.mockImplementation(async () => ({
      data: { signedUrl: `https://signed.example/v${++token}` },
      error: null,
    }));
  });

  function mountMainAvatarObserver(queryClient: QueryClient) {
    const observer = new QueryObserver(queryClient, {
      queryKey: ["carmen-main-avatar-signed", "tenant-1", mainPath],
      queryFn: () => signProfileImage("tenant-1", mainPath),
      ...signedProfileImageQueryOptions(),
      retry: 3,
    });
    const unsubscribe = observer.subscribe(() => undefined);
    return { observer, unsubscribe };
  }

  it("refetches a fresh signed URL at minute 61 and again at 125", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { observer, unsubscribe } = mountMainAvatarObserver(queryClient);
    await observer.refetch();
    expect(observer.getCurrentResult().data).toBe("https://signed.example/v1");
    expect(createSignedUrl).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(SIGNED_PROFILE_IMAGE_STALE_MS + 1);
    expect(observer.getCurrentResult().data).toBe("https://signed.example/v2");
    expect(createSignedUrl).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(SIGNED_PROFILE_IMAGE_STALE_MS + 1);
    expect(observer.getCurrentResult().data).toBe("https://signed.example/v3");
    expect(createSignedUrl).toHaveBeenCalledTimes(3);
    unsubscribe();
    vi.useRealTimers();
  });

  it("does not re-sign every minute while the observer stays mounted under an hour", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { observer, unsubscribe } = mountMainAvatarObserver(queryClient);
    await observer.refetch();
    const baseline = createSignedUrl.mock.calls.length;
    expect(baseline).toBe(1);

    await vi.advanceTimersByTimeAsync(3 * 60 * 1000);
    expect(createSignedUrl.mock.calls.length).toBe(baseline);
    unsubscribe();
    vi.useRealTimers();
  });
});
