import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { ActivateAgentCard } from "./ActivateAgentCard";

type DbError = { message: string } | null;

const mocks = vi.hoisted(() => ({
  isOwner: true,
  insertError: null as DbError,
  lookError: null as DbError,
  insert: vi.fn(),
  upsert: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: () => ({
    isOwner: mocks.isOwner,
    isSuperAdmin: false,
    isLoading: false,
  }),
}));
vi.mock("@/components/carmen/personas/PersonaLook", () => ({
  PersonaLook: () => null,
}));
vi.mock("sonner", () => ({
  toast: { success: mocks.success, error: mocks.error },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => ({
      insert: async (row: unknown) => {
        mocks.insert(table, row);
        return { error: mocks.insertError };
      },
      upsert: async (rows: unknown) => {
        mocks.upsert(table, rows);
        return { error: mocks.lookError };
      },
    }),
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.isOwner = true;
  mocks.insertError = null;
  mocks.lookError = null;
});

function renderCard() {
  render(withTestQuery(<ActivateAgentCard tenantId="tenant-a" />));
  return userEvent.setup();
}

describe("ActivateAgentCard", () => {
  it("activates the org's main agent with the picked character and typed name", async () => {
    const user = renderCard();
    await user.click(screen.getByRole("radio", { name: /לילו/ }));
    const name = screen.getByLabelText("שם הסוכן");
    expect(name).toHaveValue("לילו");
    await user.clear(name);
    expect(screen.getByRole("button", { name: "הפעלת סוכן" })).toBeDisabled();
    await user.type(name, " זומי ");
    await user.click(screen.getByRole("button", { name: "הפעלת סוכן" }));

    await waitFor(() => expect(mocks.success).toHaveBeenCalledOnce());
    expect(mocks.insert).toHaveBeenCalledExactlyOnceWith(
      "ai_agents",
      expect.objectContaining({
        tenant_id: "tenant-a",
        name: "זומי",
        is_carmen: true,
        active: true,
      }),
    );
    expect(mocks.upsert).toHaveBeenCalledExactlyOnceWith("tenant_settings", [
      expect.objectContaining({ tenant_id: "tenant-a" }),
      expect.objectContaining({ tenant_id: "tenant-a" }),
    ]);
  });

  it("reports a failed activation and saves no look", async () => {
    mocks.insertError = { message: "denied" };
    const user = renderCard();
    await user.click(screen.getByRole("button", { name: "הפעלת סוכן" }));

    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledWith("הפעלת הסוכן נכשלה: denied"),
    );
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("says the agent is active when only its look was not saved", async () => {
    mocks.lookError = { message: "denied" };
    const user = renderCard();
    await user.click(screen.getByRole("button", { name: "הפעלת סוכן" }));

    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledWith(
        expect.stringContaining("הדמות לא נשמרה: denied"),
      ),
    );
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it("offers no activation to someone who is not an owner", () => {
    mocks.isOwner = false;
    renderCard();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText(/בעלי הארגון יכולים להפעיל/)).toBeVisible();
  });
});
