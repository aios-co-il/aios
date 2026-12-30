import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { OrgMemberPhones } from "./OrgMemberPhones";

const state = vi.hoisted(() => ({
  calls: [] as Array<[string, Record<string, unknown>]>,
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: async (name: string, args: Record<string, unknown>) => {
      state.calls.push([name, args]);
      const members = [
        {
          user_id: "owner",
          full_name: "בעלים",
          email: null,
          phone: null,
          known_phone: null,
        },
        {
          user_id: "raya",
          full_name: "רעיה",
          email: null,
          phone: null,
          known_phone: "972507654321",
          known_source: "profile",
        },
        {
          user_id: "dani",
          full_name: "דני",
          email: null,
          phone: "972501234567",
        },
      ];
      return {
        data: name === "tenant_member_phone_list" ? members : null,
        error: null,
      };
    },
  },
}));

/** The calls that change something. */
function writes() {
  return state.calls.filter(([name]) => name !== "tenant_member_phone_list");
}

beforeEach(() => {
  state.calls = [];
});

describe("OrgMemberPhones", () => {
  it("lists admins too and saves the phone the admin typed", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OrgMemberPhones tenantId="tenant-a" />));

    await user.type(
      await screen.findByLabelText("מספר הוואטסאפ של בעלים"),
      "0507677613",
    );
    await user.click(
      screen.getByRole("button", { name: "שמירת המספר של בעלים" }),
    );

    await waitFor(() =>
      expect(writes()).toEqual([
        [
          "tenant_member_phone_save",
          {
            p_tenant_id: "tenant-a",
            p_user_id: "owner",
            p_phone: "0507677613",
          },
        ],
      ]),
    );
  });

  it("fills in the phone the org already holds, for the admin to approve", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OrgMemberPhones tenantId="tenant-a" />));

    expect(await screen.findByLabelText("מספר הוואטסאפ של רעיה")).toHaveValue(
      "972507654321",
    );
    expect(screen.getByText(/המשתמש הקליד בעצמו/)).toBeInTheDocument();
    expect(writes()).toEqual([]);
    await user.click(
      screen.getByRole("button", { name: "שמירת המספר של רעיה" }),
    );

    await waitFor(() =>
      expect(writes()).toEqual([
        [
          "tenant_member_phone_save",
          {
            p_tenant_id: "tenant-a",
            p_user_id: "raya",
            p_phone: "972507654321",
          },
        ],
      ]),
    );
  });

  it("clears a set phone", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OrgMemberPhones tenantId="tenant-a" />));

    await user.click(
      await screen.findByRole("button", { name: "מחיקת המספר של דני" }),
    );

    await waitFor(() =>
      expect(writes()).toEqual([
        [
          "tenant_member_phone_remove",
          { p_tenant_id: "tenant-a", p_user_id: "dani" },
        ],
      ]),
    );
  });
});
