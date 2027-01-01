import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { OwnClaudeThread } from "./OwnClaudeThread";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

/** Shows the button to a member whose own Claude has this name, or who has none. */
function renderFor(label: string | null) {
  rpc.mockReset().mockImplementation((name: string) =>
    Promise.resolve({
      data:
        name === "own_claude_label"
          ? label
          : [
              {
                id: "1",
                surface: "whatsapp",
                role: "user",
                content: "החוזה נחתם",
                created_at: "2027-01-01T09:00:00Z",
              },
            ],
      error: null,
    }),
  );
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <OwnClaudeThread tenantId="org" />
    </QueryClientProvider>,
  );
}

it("opens the member's thread with their own Claude", async () => {
  renderFor("זומי");

  fireEvent.click(
    await screen.findByRole("button", { name: "כל השיחה עם זומי" }),
  );

  expect(await screen.findByText("החוזה נחתם")).toBeVisible();
  expect(rpc).toHaveBeenCalledWith("own_claude_thread", {
    p_tenant_id: "org",
    p_limit: 60,
  });
});

it("shows nothing to a member without one", async () => {
  const { container } = renderFor(null);

  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith("own_claude_label", {
      p_tenant_id: "org",
    }),
  );
  expect(container).toBeEmptyDOMElement();
});
