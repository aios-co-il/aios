import { act, render, screen, waitFor } from "@testing-library/react";
import { onlineManager } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { PersonalApiKeyCard } from "./PersonalApiKeyCard";
const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  deletes: vi.fn(),
  userId: "u" as string | undefined,
  deleteError: { message: "denied" } as { message: string } | null,
}));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: mocks.userId }),
}));
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: "u" } } }) },
    from: () => ({
      select: () => ({
        limit: () => ({
          maybeSingle: async () => ({ data: { user_id: "u" }, error: null }),
        }),
      }),
      delete: () => ({
        eq: async (column: string, userId: string) => {
          mocks.deletes(column, userId);
          return { error: mocks.deleteError };
        },
      }),
    }),
  },
}));
beforeEach(() => {
  mocks.toast.mockClear();
  mocks.deletes.mockClear();
  mocks.userId = "u";
  mocks.deleteError = { message: "denied" };
});

afterEach(() => onlineManager.setOnline(true));

describe("personal API key deletion", () => {
  it("reports an offline deletion failure without replaying removal on reconnect", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<PersonalApiKeyCard />));
    const remove = await screen.findByRole("button", { name: "הסר" });

    onlineManager.setOnline(false);
    await user.click(remove);
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({ variant: "destructive" }),
      ),
    );
    expect(mocks.deletes).toHaveBeenCalledExactlyOnceWith("user_id", "u");

    mocks.deleteError = null;
    await act(async () => onlineManager.setOnline(true));
    expect(mocks.deletes).toHaveBeenCalledTimes(1);
    expect(mocks.toast).not.toHaveBeenCalledWith(
      expect.objectContaining({ title: "המפתח הוסר" }),
    );
  });

  it("disables removal when there is no authenticated user", async () => {
    mocks.userId = undefined;
    render(withTestQuery(<PersonalApiKeyCard />));

    expect(await screen.findByRole("button", { name: "הסר" })).toBeDisabled();
  });

  it("confirms a successful delete", async () => {
    mocks.deleteError = null;
    const user = userEvent.setup();
    render(withTestQuery(<PersonalApiKeyCard />));
    await user.click(await screen.findByRole("button", { name: "הסר" }));
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: "המפתח הוסר" }),
      ),
    );
  });

  it("shows an error instead of success when deletion fails", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<PersonalApiKeyCard />));
    await user.click(await screen.findByRole("button", { name: "הסר" }));
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({ variant: "destructive" }),
      ),
    );
    expect(mocks.toast).not.toHaveBeenCalledWith(
      expect.objectContaining({ title: "המפתח הוסר" }),
    );
  });
});
