import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { MyClaudeConnections } from "./MyClaudeConnections";

const state = vi.hoisted(() => ({
  line: null as string | null,
  moves: [] as Array<Record<string, unknown>>,
  refusal: null as Error | null,
}));

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        order: async () => ({
          data: [{ id: "line-052", display_name: "זומי" }],
          error: null,
        }),
      };
      return chain;
    },
    rpc: async (name: string, args: Record<string, unknown>) => {
      if (name === "tenant_claude_my_connections") {
        return {
          data: [
            {
              link_id: "link-1",
              integration_id: state.line,
              wake_word: "זומי",
            },
          ],
          error: null,
        };
      }
      state.moves.push(args);
      if (!state.refusal) {
        state.line = "line-052";
      }
      return { data: null, error: state.refusal };
    },
  },
}));

/** Picks the 052 line for the saved connection and moves it there. */
async function moveTo052() {
  const user = userEvent.setup();
  render(withTestQuery(<MyClaudeConnections tenantId="tenant-a" />));
  await user.click(await screen.findByLabelText('הקו של "זומי"'));
  await user.click(await screen.findByRole("option", { name: "זומי" }));
  await user.click(screen.getByRole("button", { name: "העברה לקו הזה" }));
}

beforeEach(() => {
  state.line = null;
  state.moves = [];
  state.refusal = null;
  vi.clearAllMocks();
});

describe("MyClaudeConnections", () => {
  it("moves a saved connection to the chosen line without a URL or token", async () => {
    await moveTo052();

    await waitFor(() => expect(toast.success).toHaveBeenCalledOnce());
    expect(state.moves).toEqual([
      {
        p_tenant_id: "tenant-a",
        p_link_id: "link-1",
        p_integration_id: "line-052",
      },
    ]);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "העברה לקו הזה" }),
      ).toBeDisabled(),
    );
  });

  it("shows why a move was refused", async () => {
    state.refusal = new Error("taken");
    await moveTo052();

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("ההעברה נכשלה: taken"),
    );
  });
});
