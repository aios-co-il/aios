import { QueryClient, QueryObserver, useQuery } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { placeholderDataForTenantInQueryKey } from "@/lib/queryPlaceholderSameTenant";
import { createTestQueryHarness } from "@/test/withTestQuery";
import {
  invalidateSignedProfileImageCache,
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

const t1Path = "t1/agent-avatars/campaigner/c.png";
const t2Path = "t2/agent-avatars/campaigner/c.png";
const t1Signed =
  "https://signed.example/signed/t1/agent-avatars/campaigner/c.png";
const t2Signed =
  "https://signed.example/signed/t2/agent-avatars/campaigner/c.png";

function signedMainAvatarOptions(tenantId: string, path: string) {
  return {
    queryKey: ["carmen-main-avatar-signed", tenantId, path] as const,
    queryFn: () => signProfileImage(tenantId, path),
    ...signedProfileImageQueryOptions(),
    placeholderData: placeholderDataForTenantInQueryKey<string | null>(
      tenantId,
    ),
    retry: 3,
  };
}

function signedSkinAvatarOptions(tenantId: string, path: string) {
  return {
    queryKey: ["carmen-skin-avatar", tenantId, path] as const,
    queryFn: () => signProfileImage(tenantId, path),
    ...signedProfileImageQueryOptions(),
    placeholderData: placeholderDataForTenantInQueryKey<string | null>(
      tenantId,
    ),
    retry: 3,
  };
}

function useSignedMainAvatar(tenantId: string, path: string) {
  return useQuery(signedMainAvatarOptions(tenantId, path));
}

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
    const observer = new QueryObserver(
      queryClient,
      signedMainAvatarOptions(
        "tenant-1",
        "tenant-1/agent-avatars/main/portrait.png",
      ),
    );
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

describe("carmen signed-avatar tenant switch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetSignedProfileImageCacheForTests();
  });

  function assertNeverShowsT1(url: string | null | undefined) {
    expect(url ?? "").not.toContain("/signed/t1/");
  }

  it("I1: after org switch, t2 never shows t1 signed avatar within 300ms", async () => {
    let releaseT2Sign!: () => void;
    const t2SignGate = new Promise<void>((resolve) => {
      releaseT2Sign = resolve;
    });
    createSignedUrl.mockImplementation(async (path: string) => {
      if (path.startsWith("t1/")) {
        return { data: { signedUrl: t1Signed }, error: null };
      }
      await t2SignGate;
      return { data: { signedUrl: t2Signed }, error: null };
    });

    const { queryClient, wrapper } = createTestQueryHarness();
    let tenantId = "t1";
    const { result, rerender } = renderHook(
      () => useSignedMainAvatar(tenantId, tenantId === "t1" ? t1Path : t2Path),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBe(t1Signed);

    tenantId = "t2";
    rerender();
    assertNeverShowsT1(result.current.data);
    await new Promise((resolve) => setTimeout(resolve, 300));
    assertNeverShowsT1(result.current.data);

    releaseT2Sign();
    await waitFor(() => expect(result.current.data).toBe(t2Signed));
    expect(
      queryClient.getQueryCache().findAll({
        queryKey: ["carmen-main-avatar-signed", "t2", t2Path],
      }),
    ).toHaveLength(1);
  });

  it("never shows t1 avatar on t2 during sign-failure retries", async () => {
    createSignedUrl.mockImplementation(async (path: string) => {
      if (path.startsWith("t1/")) {
        return { data: { signedUrl: t1Signed }, error: null };
      }
      return { data: null, error: { message: "storage down" } };
    });

    const { wrapper } = createTestQueryHarness();
    let tenantId = "t1";
    const { result, rerender } = renderHook(
      () => useSignedMainAvatar(tenantId, tenantId === "t1" ? t1Path : t2Path),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    tenantId = "t2";
    rerender();

    await waitFor(
      () => {
        assertNeverShowsT1(result.current.data);
        expect(result.current.isError).toBe(true);
      },
      { timeout: 10_000 },
    );
  }, 15_000);

  it("keeps the same tenant avatar visible while a refetch is in flight", async () => {
    let releaseRefetch!: () => void;
    const refetchGate = new Promise<void>((resolve) => {
      releaseRefetch = resolve;
    });
    createSignedUrl
      .mockResolvedValueOnce({
        data: { signedUrl: t1Signed },
        error: null,
      })
      .mockImplementation(async () => {
        await refetchGate;
        return {
          data: { signedUrl: "https://signed.example/t1-refreshed" },
          error: null,
        };
      });

    const { wrapper } = createTestQueryHarness();
    const { result } = renderHook(() => useSignedMainAvatar("t1", t1Path), {
      wrapper,
    });

    await waitFor(() => expect(result.current.data).toBe(t1Signed));
    invalidateSignedProfileImageCache("t1", t1Path);
    void result.current.refetch();
    expect(result.current.data).toBe(t1Signed);
    releaseRefetch();
    await waitFor(() =>
      expect(result.current.data).toBe("https://signed.example/t1-refreshed"),
    );
  });

  it("applies the same tenant guard on carmen-skin-avatar queries", async () => {
    let releaseT2Sign!: () => void;
    const t2SignGate = new Promise<void>((resolve) => {
      releaseT2Sign = resolve;
    });
    createSignedUrl.mockImplementation(async (path: string) => {
      if (path.startsWith("t1/")) {
        return { data: { signedUrl: t1Signed }, error: null };
      }
      await t2SignGate;
      return { data: { signedUrl: t2Signed }, error: null };
    });

    const { wrapper } = createTestQueryHarness();
    let tenantId = "t1";
    const { result, rerender } = renderHook(
      () =>
        useQuery(
          signedSkinAvatarOptions(
            tenantId,
            tenantId === "t1" ? t1Path : t2Path,
          ),
        ),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    tenantId = "t2";
    rerender();
    assertNeverShowsT1(result.current.data);
    await new Promise((resolve) => setTimeout(resolve, 300));
    assertNeverShowsT1(result.current.data);
    releaseT2Sign();
    await waitFor(() => expect(result.current.data).toBe(t2Signed));
  });
});
