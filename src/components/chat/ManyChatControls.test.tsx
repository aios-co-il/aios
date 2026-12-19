import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { ManyChatControls } from "./ManyChatControls";

const invoke = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke } },
}));

stubRadixPointer();

describe("ManyChat tag cache consumers", () => {
  it("normalizes fetched and externally cached tags without changing the shared cache", async () => {
    const fetchedTags = [null, { id: 7, name: 123 }, { name: "No identity" }];
    invoke.mockResolvedValue({ data: { tags: fetchedTags }, error: null });
    const { queryClient, wrapper } = createTestQueryHarness();
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    render(
      <ManyChatControls
        contactId="contact"
        contactType="lead"
        subscriberId="subscriber"
        tenantId="tenant"
      />,
      { wrapper },
    );

    await user.click(await screen.findByRole("combobox"));

    expect(await screen.findByRole("option", { name: "123" })).toBeVisible();
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(queryClient.getQueryData(["manychat-tags", "tenant"])).toStrictEqual(
      fetchedTags,
    );

    await user.keyboard("{Escape}");
    const settingsTags = [null, { id: 9, name: 456 }, { name: "No identity" }];
    act(() =>
      queryClient.setQueryData(["manychat-tags", "tenant"], settingsTags),
    );
    await user.click(screen.getByRole("combobox"));

    expect(await screen.findByRole("option", { name: "456" })).toBeVisible();
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(queryClient.getQueryData(["manychat-tags", "tenant"])).toStrictEqual(
      settingsTags,
    );
  });
});
