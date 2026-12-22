import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { useIntegrationSettings } from "./useMappingData";

const single = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ single }) }) }),
  },
}));

beforeEach(() => single.mockReset());

describe("Facebook settings storage boundary", () => {
  it("validates the mapping container while retaining its original identity and keys", async () => {
    const mappings = {
      ["__proto__"]: { provider_extension: true },
      legacy: "still removable",
      form: { field_mappings: { email: "email" } },
    };
    const settings = {
      page_id: "page",
      custom: { kept: true },
      form_mappings: mappings,
    };
    single.mockResolvedValue({ data: { settings }, error: null });
    const { wrapper } = createTestQueryHarness();

    const { result } = renderHook(() => useIntegrationSettings("integration"), {
      wrapper,
    });

    await waitFor(() => expect(result.current?.form_mappings).toBe(mappings));
    expect(Object.keys(result.current?.form_mappings ?? {})).toEqual([
      "__proto__",
      "legacy",
      "form",
    ]);
    expect(result.current).toEqual(settings);
  });

  it.each([null, [], "serialized", 42, false])(
    "omits malformed mapping containers: %j",
    async (form_mappings) => {
      single.mockResolvedValue({
        data: { settings: { page_id: "page", form_mappings } },
        error: null,
      });
      const { wrapper } = createTestQueryHarness();

      const { result } = renderHook(
        () => useIntegrationSettings("integration"),
        { wrapper },
      );

      await waitFor(() =>
        expect(result.current).toEqual({
          page_id: "page",
          form_mappings: undefined,
        }),
      );
    },
  );
});
