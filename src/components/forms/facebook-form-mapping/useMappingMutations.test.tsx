import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import type { StoredFacebookSettings } from "./useMappingData";
import { useIntegrationSettings } from "./useMappingData";
import { useEditorState } from "./useEditorState";
import { useMappingMutations } from "./useMappingMutations";

const mocks = vi.hoisted(() => ({
  write: vi.fn(),
  read: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ single: () => mocks.read() }) }),
      update: (value: unknown) => ({ eq: () => mocks.write(value) }),
    }),
    functions: { invoke: vi.fn() },
  },
}));
vi.mock("sonner", () => ({
  toast: { error: mocks.error, success: vi.fn(), warning: vi.fn() },
}));

beforeEach(() => vi.clearAllMocks());

describe("Facebook mapping save cache", () => {
  it("keeps the cached mapping unchanged when persistence rejects the new mapping", async () => {
    const harness = createTestQueryHarness();
    const settings = { form_mappings: { saved: { form_name: "Saved form" } } };
    const key = ["facebook-integration-settings", "integration"];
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

  it("refreshes settings after deletion so the next save cannot restore the deleted mapping", async () => {
    const harness = createTestQueryHarness();
    let stored: StoredFacebookSettings = {
      form_mappings: { removed: { form_name: "Removed form" } },
    };
    mocks.read.mockImplementation(async () => ({
      data: { settings: stored },
      error: null,
    }));
    mocks.write.mockImplementation(
      async ({ settings }: { settings: StoredFacebookSettings }) => {
        stored = settings;
        return { error: null };
      },
    );
    const { result } = renderHook(
      () => {
        const settings = useIntegrationSettings("integration");
        const editor = useEditorState();
        const mutations = useMappingMutations(
          "tenant",
          "integration",
          settings,
          editor,
          undefined,
        );
        return { settings, editor, mutations };
      },
      { wrapper: harness.wrapper },
    );
    await waitFor(() =>
      expect(result.current.settings?.form_mappings).toHaveProperty("removed"),
    );

    await act(async () => {
      await result.current.mutations.deleteFormMutation.mutateAsync("removed");
    });
    await waitFor(() =>
      expect(result.current.settings?.form_mappings).not.toHaveProperty(
        "removed",
      ),
    );

    act(() => result.current.editor.setSelectedFormId("new-form"));
    await act(async () => {
      await result.current.mutations.saveMappingsMutation.mutateAsync();
    });
    expect(stored.form_mappings).toHaveProperty("new-form");
    expect(stored.form_mappings).not.toHaveProperty("removed");
  });
});
