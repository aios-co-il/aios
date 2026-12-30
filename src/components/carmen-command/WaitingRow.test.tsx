import type { ComponentProps } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WaitingRow } from "./WaitingRow";

vi.mock("@/hooks/useCarmenIdentity", () => ({
  useCarmenIdentity: () => ({ name: "לילו" }),
}));
vi.mock("@/components/shared/assistantVoice", async (original) => ({
  ...(await original<object>()),
  useAssistantVoice: () => ({ name: "לילו", gender: "female" }),
}));
vi.mock("@/hooks/useCarmenAvatarStyle", () => ({
  useCarmenAvatarStyle: () => ({ style: "orbs" }),
}));
vi.mock("@/components/agents/tabs/project-routes/useProjectRoutes", () => ({
  useProjectRoutes: () => ({
    data: [
      {
        id: "r",
        trigger_word: "לילו",
        aliases: [],
        label: "לילו",
        emoji: "🐙",
        is_default: true,
        active: true,
        purpose: "chat",
      },
    ],
  }),
}));

/** Renders the row for a message on its way to the main agent. */
function row(props: Partial<ComponentProps<typeof WaitingRow>> = {}) {
  return render(
    <WaitingRow
      tenantId="t"
      messages={[{ role: "user", content: "מה בלוז?" }]}
      busy={false}
      sending
      answering={false}
      toMainAgent
      browserStep={false}
      {...props}
    />,
  );
}

describe("WaitingRow", () => {
  it("shows her checking as soon as the message is sent", () => {
    row();
    expect(screen.getByRole("status")).toHaveTextContent("אני בודקת את זה");
  });

  it("steps aside once the answer streams, and names no project for another brain", () => {
    row({ answering: true });
    row({ toMainAgent: false, busy: true });
    expect(screen.queryByText("אני בודקת את זה")).toBeNull();
  });

  it("shows the browser step instead of the project", () => {
    row({ busy: true, browserStep: true });
    expect(screen.getByText("עובדת בדפדפן שלך…")).toBeInTheDocument();
    expect(screen.queryByText("אני בודקת את זה")).toBeNull();
  });
});
