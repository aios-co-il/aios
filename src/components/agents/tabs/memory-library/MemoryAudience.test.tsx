import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MemoryItem } from "@/hooks/useAgentMemory";
import { withTestQuery } from "@/test/withTestQuery";
import { MemoryAudience } from "./MemoryAudience";

const state = vi.hoisted(() => ({ isSuperAdmin: false, rpc: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: state.rpc },
}));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: "me" }),
}));
vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: () => ({ isSuperAdmin: state.isSuperAdmin }),
}));

beforeEach(() => {
  state.isSuperAdmin = false;
  state.rpc.mockReset();
});

describe("MemoryAudience", () => {
  it("lets the memory's own person open it to everyone and close it again", async () => {
    state.rpc
      .mockResolvedValueOnce({ data: "everyone", error: null })
      .mockResolvedValueOnce({ data: "owner", error: null });
    show({ audience: "owner", owner_user_id: "me" });

    await userEvent.click(screen.getByRole("button", { name: "פתח לכולם" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "סגור לכולם" }),
    );

    expect(await screen.findByText("פרטי")).toBeInTheDocument();
    expect(state.rpc.mock.calls).toEqual([
      ["carmen_memory_share", { p_memory_id: "memory", p_everyone: true }],
      ["carmen_memory_share", { p_memory_id: "memory", p_everyone: false }],
    ]);
  });

  it("keeps the memory private when the change fails", async () => {
    state.rpc.mockResolvedValue({ data: null, error: new Error("refused") });
    show({ audience: "owner", owner_user_id: "me" });

    await userEvent.click(screen.getByRole("button", { name: "פתח לכולם" }));

    expect(
      await screen.findByRole("button", { name: "פתח לכולם" }),
    ).toBeEnabled();
    expect(screen.getByText("פרטי")).toBeInTheDocument();
  });

  it("offers no change on someone else's or a client's memory", () => {
    show({ audience: "everyone", owner_user_id: "other" });
    show({ audience: "client", owner_user_id: "me" });

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("lets a super admin open a memory of an unrecorded person", () => {
    state.isSuperAdmin = true;
    show({ audience: "unassigned", owner_user_id: null });

    expect(screen.getByRole("button", { name: "פתח לכולם" })).toBeEnabled();
  });
});

function show(memory: Pick<MemoryItem, "audience" | "owner_user_id">) {
  render(
    withTestQuery(
      <MemoryAudience
        item={{
          id: "memory",
          category: "instructions",
          subcategory: null,
          path: null,
          title: "Title",
          summary: null,
          importance: 50,
          created_at: "2026-12-31T10:00:00Z",
          ...memory,
        }}
      />,
    ),
  );
}
