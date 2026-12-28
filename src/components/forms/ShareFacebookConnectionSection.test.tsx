import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { ShareFacebookConnectionSection } from "./ShareFacebookConnectionSection";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const db = vi.hoisted(() => {
  const state: { insertError: Error | null } = { insertError: null };
  return state;
});

vi.mock("sonner", () => ({ toast }));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ user: { id: "user-1" } }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        eq: () =>
          table === "tenant_users"
            ? Promise.resolve({
                data: [
                  {
                    tenant_id: "tenant-2",
                    role: "member",
                    tenants: { id: "tenant-2", name: "Other org", slug: "o" },
                  },
                ],
                error: null,
              })
            : { eq: async () => ({ data: [], error: null }) },
      }),
      insert: async () => ({ error: db.insertError }),
    }),
  },
}));

/** Ticks the other organization and saves. */
async function shareWithOtherOrg() {
  const user = userEvent.setup();
  render(
    withTestQuery(
      <ShareFacebookConnectionSection
        integrationId="integration-1"
        currentTenantId="tenant-1"
      />,
    ),
  );
  await user.click(await screen.findByLabelText("Other org"));
  await user.click(screen.getByRole("button", { name: "שמור שיתופים" }));
}

describe("saving Facebook connection shares", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.insertError = null;
  });

  it("shows the error of a share that was not saved", async () => {
    db.insertError = new Error("not allowed");
    await shareWithOtherOrg();

    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "שגיאה בשמירת השיתופים: not allowed",
      ),
    );
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("confirms a saved share", async () => {
    await shareWithOtherOrg();

    await vi.waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("השיתופים נשמרו בהצלחה"),
    );
    expect(toast.error).not.toHaveBeenCalled();
  });
});
