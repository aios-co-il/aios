import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { useEditorState } from "./useEditorState";
import { useMappingMutations } from "./useMappingMutations";

const mocks = vi.hoisted(() => ({
  write: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      update: (value: unknown) => ({ eq: () => mocks.write(value) }),
    }),
    functions: { invoke: vi.fn() },
  },
}));
vi.mock("sonner", () => ({
  toast: { error: mocks.error, success: vi.fn(), warning: vi.fn() },
}));

describe("Facebook mapping save cache", () => {
  it("keeps the cached mapping unchanged when persistence rejects the new mapping", async () => {
    const harness = createTestQueryHarness();
    const settings = { form_mappings: { saved: { form_name: "Saved form" } } };
    const key = ["facebook-integration-settings", "tenant"];
    harness.queryClient.setQueryData(key, settings);
    mocks.write.mockResolvedValue({ error: new Error("write rejected") });
    const { result } = renderHook(
      () => {
        const editor = useEditorState();
        const mutations = useMappingMutations(
          "tenant",
          "integration",
          settings,
          editor,
          undefined,
        );
        return { editor, mutations };
      },
      { wrapper: harness.wrapper },
    );
    act(() => result.current.editor.setSelectedFormId("new-form"));
    await act(async () => {
      await expect(
        result.current.mutations.saveMappingsMutation.mutateAsync(),
      ).rejects.toThrow("write rejected");
    });
    expect(mocks.write).toHaveBeenCalledWith(
      expect.objectContaining({
        settings: expect.objectContaining({
          form_mappings: expect.objectContaining({
            "new-form": expect.any(Object),
          }),
        }),
      }),
    );
    expect(harness.queryClient.getQueryData(key)).toEqual({
      form_mappings: { saved: { form_name: "Saved form" } },
    });
    expect(mocks.error).toHaveBeenCalledWith(
      expect.stringContaining("write rejected"),
    );
  });
});
