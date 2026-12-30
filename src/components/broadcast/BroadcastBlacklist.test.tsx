import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BroadcastBlacklist } from "./BroadcastBlacklist";

vi.mock("@/hooks/useBroadcastBlacklist", () => ({
  useBroadcastBlacklist: () => ({
    list: {
      isLoading: false,
      data: [
        entry("blocked", "972500000001", "whatsapp_reply", null),
        entry("hidden", "200000000000001", "whatsapp_reply_hidden", "דנה"),
      ],
    },
    add: { isPending: false },
    remove: { isPending: false },
  }),
}));
vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: () => ({ isOwner: true }),
}));
vi.mock("./WhatsappUnsubscribeSetting", () => ({
  WhatsappUnsubscribeSetting: () => null,
}));

/** A blacklist row. */
function entry(
  id: string,
  phone: string,
  source: string,
  reason: string | null,
) {
  const created_at = "2026-12-30T08:00:00Z";
  return { id, phone, email: null, channel: "all", source, reason, created_at };
}

afterEach(cleanup);

describe("BroadcastBlacklist", () => {
  it("shows a hidden number's request as not blocked yet, by name", async () => {
    const user = userEvent.setup();
    render(<BroadcastBlacklist />);

    expect(screen.getByText("972500000001")).toBeInTheDocument();
    expect(screen.getByText(/דנה/)).toHaveTextContent("לחסום אותו ידנית");
    expect(screen.getAllByText("עדיין לא חסום")).toHaveLength(1);
    expect(screen.queryByText("200000000000001")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "סמן כטופל" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      "יש לחסום כאן את המספר האמיתי",
    );
  });
});
