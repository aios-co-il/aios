import { act, renderHook } from "@testing-library/react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { useArticleGeneration } from "./useArticleGeneration";
import { useImageRegeneration } from "./useImageRegeneration";

const invoke = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke } },
}));
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

const MISSING_KEY = "OpenAI API key חסר בהגדרות האינטגרציות";

/** A refused request, the way supabase-js reports a 400 from the function. */
function refusedRequest() {
  return {
    data: null,
    error: new FunctionsHttpError(
      new Response(JSON.stringify({ error: MISSING_KEY }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }),
    ),
  };
}

describe("article generation failures", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("shows why writing failed when the function refuses the request", async () => {
    invoke.mockResolvedValue(refusedRequest());
    const { result } = renderHook(() => useArticleGeneration("tenant-a"), {
      wrapper: createTestQueryHarness().wrapper,
    });
    await act(() => result.current.generateArticles(["article-a"]));
    expect(toast.error).toHaveBeenCalledWith(
      `0 מאמרים נכתבו, 1 נכשלו: ${MISSING_KEY}`,
    );
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it("shows the reason an article failed inside a successful reply", async () => {
    invoke
      .mockResolvedValueOnce({
        data: { generated: 1, failed: 0, results: [{ id: "a", ok: true }] },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          generated: 0,
          failed: 1,
          results: [{ id: "b", ok: false, error: "המאמר קצר מדי" }],
        },
        error: null,
      });
    const { result } = renderHook(() => useArticleGeneration("tenant-a"), {
      wrapper: createTestQueryHarness().wrapper,
    });
    await act(() => result.current.generateArticles(["a", "b"]));
    expect(toast.warning).toHaveBeenCalledWith(
      "1 מאמרים נכתבו, 1 נכשלו: המאמר קצר מדי",
    );
  });

  it("shows why image regeneration failed", async () => {
    invoke.mockResolvedValue(refusedRequest());
    const { result } = renderHook(() => useImageRegeneration("tenant-a"), {
      wrapper: createTestQueryHarness().wrapper,
    });
    await act(() => result.current.generateArticleImages(["article-a"]));
    expect(toast.error).toHaveBeenCalledWith(
      `0 מאמרים קיבלו תמונות חדשות, 1 נכשלו: ${MISSING_KEY}`,
    );
  });
});
