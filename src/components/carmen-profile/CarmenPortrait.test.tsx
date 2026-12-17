import { fireEvent, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CarmenPortrait } from "./CarmenPortrait";
import { CARMEN_CHARACTER } from "@/lib/agentSeats";
import { resetSignedProfileImageCacheForTests } from "@/lib/profileAvatars";

const createSignedUrl = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({ createSignedUrl }),
    },
  },
}));

describe("CarmenPortrait", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetSignedProfileImageCacheForTests();
    createSignedUrl.mockResolvedValue({
      data: { signedUrl: "https://signed.example/refreshed" },
      error: null,
    });
  });

  it("re-signs once on image error then falls back if refresh still fails", async () => {
    const path = "tenant-1/agent-avatars/main/a.png";
    const { container } = render(
      <CarmenPortrait
        image="https://signed.example/expired"
        custom
        signedStorage={{ tenantId: "tenant-1", path }}
        fallbackImage={CARMEN_CHARACTER}
      />,
    );
    const imgs = container.querySelectorAll("img");
    fireEvent.error(imgs[0]!);
    await waitFor(() => {
      expect(createSignedUrl).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(imgs[0]?.getAttribute("src")).toBe(
        "https://signed.example/refreshed",
      );
    });

    createSignedUrl.mockResolvedValueOnce({
      data: null,
      error: { message: "x" },
    });
    fireEvent.error(imgs[0]!);
    await waitFor(() => {
      expect(imgs[0]?.getAttribute("src")).toBe(CARMEN_CHARACTER);
    });
  });

  it("falls back when forced re-sign rejects without an unhandled rejection", async () => {
    const path = "tenant-1/agent-avatars/main/a.png";
    const rejections: Array<unknown> = [];
    const onRejection = (event: PromiseRejectionEvent) => {
      rejections.push(event.reason);
    };
    window.addEventListener("unhandledrejection", onRejection);
    createSignedUrl.mockRejectedValueOnce(new Error("network"));

    const { container } = render(
      <CarmenPortrait
        image="https://signed.example/expired"
        custom
        signedStorage={{ tenantId: "tenant-1", path }}
        fallbackImage={CARMEN_CHARACTER}
      />,
    );
    const img = container.querySelector("img");
    fireEvent.error(img!);
    await waitFor(() => {
      expect(img?.getAttribute("src")).toBe(CARMEN_CHARACTER);
    });
    await Promise.resolve();
    window.removeEventListener("unhandledrejection", onRejection);
    expect(rejections).toEqual([]);
  });
});
