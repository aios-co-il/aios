import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectPickRow } from "./ProjectPickRow";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

const base = { emoji: "🐙", active: true, purpose: "chat" };
const routes = [
  {
    ...base,
    id: "cto",
    trigger_word: "CTO",
    label: "CTO",
    is_default: false,
  },
  {
    ...base,
    id: "lilo",
    trigger_word: "לילו",
    label: "לילו",
    is_default: true,
  },
];

/** A message at this minute of 1.1.2027. */
function said(
  minute: number,
  surface: string,
  role: string,
  content: string,
): Record<string, string> {
  const created_at = new Date(2027, 0, 1, 9, minute).toISOString();
  return { id: `${minute}`, surface, role, content, created_at };
}

function renderRow(value: string | null) {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ProjectPickRow routes={routes} value={value} onChange={vi.fn()} />
    </QueryClientProvider>,
  );
}

describe("the thread with a project", () => {
  beforeEach(() => rpc.mockReset());

  it("opens what was said everywhere, oldest first, each part with its place", async () => {
    rpc.mockResolvedValue({
      data: [
        said(3, "app", "user", "ממשיכים מכאן"),
        said(2, "whatsapp", "assistant", "🐙 *לילו*\nסגרתי"),
        said(1, "whatsapp", "user", "תסגרי את זה"),
      ],
      error: null,
    });
    renderRow(null);
    expect(rpc).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "כל השיחה עם לילו" }));

    const whatsapp = await screen.findByRole("region", { name: /^וואטסאפ/ });
    expect(within(whatsapp).getByText("תסגרי את זה")).toBeVisible();
    expect(within(whatsapp).getByText("סגרתי")).toBeVisible();
    const parts = screen.getAllByRole("region").map((part) => part.textContent);
    expect(parts).toHaveLength(2);
    expect(parts[1]).toContain("ממשיכים מכאן");
    expect(rpc).toHaveBeenCalledWith("carmen_project_thread", {
      p_route_id: "lilo",
      p_limit: 60,
    });
  });

  it("opens the picked project's thread and says when it can't be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    rpc.mockResolvedValue({ data: null, error: new Error("offline") });
    renderRow("cto");

    fireEvent.click(screen.getByRole("button", { name: "כל השיחה עם CTO" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("לא הצלחתי");
  });
});
