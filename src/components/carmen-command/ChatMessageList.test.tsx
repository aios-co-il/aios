import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ChatMessageList, type ListedMessage } from "./ChatMessageList";
import { ProjectFocusBanner } from "./ProjectVoice";
import { FALLBACK_BRAIN_ROUTES } from "@/lib/agentChannelRouting";
import { filterMessagesForRoute } from "@/lib/agentSeats";

vi.mock("@/hooks/useCarmenIdentity", () => ({
  useCarmenIdentity: () => ({
    name: "כרמן",
    image: "carmen.png",
    custom: false,
    activeSkin: null,
  }),
}));
vi.mock("@/hooks/useCarmenAvatarStyle", () => ({
  useCarmenAvatarStyle: () => ({ style: "orbs" }),
}));

const LILO = { label: "לילו", emoji: "🐙" };
const SENT: ListedMessage = {
  role: "assistant",
  content: "🐙 העברתי ל-לילו ✅ התשובה תגיע לכאן.",
};

function list(messages: Array<ListedMessage>, streamingText = "") {
  return render(
    <ChatMessageList
      messages={messages}
      answerRef={createRef()}
      lastAnswerIndex={-1}
      streamingText={streamingText}
      streamSprite="carmen.png"
    />,
  );
}

describe("ChatMessageList", () => {
  it("shows Carmen's hand-off line as the project answering", () => {
    list([{ role: "user", content: "מה בלוז?" }, SENT]);

    expect(screen.getByRole("status")).toHaveTextContent("לילו עונה…");
    expect(screen.queryByText(/העברתי ל-לילו/)).toBeNull();
  });

  it("shows the project's reply under its own symbol and name, without the hand-off", () => {
    const { container } = list([
      { role: "user", content: "מה בלוז?" },
      SENT,
      { role: "assistant", content: "🐙 *לילו*\nמחר פנוי", project: LILO },
    ]);

    expect(screen.queryByRole("status")).toBeNull();
    expect(
      container.querySelector(".is-agent .cc-msg-avatar"),
    ).toHaveTextContent("🐙");
    expect(
      container.querySelector(".is-agent .cc-msg-bubble"),
    ).toHaveTextContent("לילומחר פנוי");
    expect(screen.queryByText(/\*לילו\*/)).toBeNull();
  });

  it("clears the answering line in Carmen's seat once the reply arrives", () => {
    const carmen = FALLBACK_BRAIN_ROUTES.find((r) => r.slug === "internal")!;
    const reply: ListedMessage = {
      role: "assistant",
      speaker: "claude",
      channel: "claude",
      content: "🐙 *לילו*\nמחר פנוי",
      project: LILO,
    };
    list(
      filterMessagesForRoute(
        [
          { role: "user", content: "לילו מה בלוז?" },
          { ...SENT, channel: "internal" },
          reply,
        ],
        carmen,
      ),
    );

    expect(screen.queryByText("לילו עונה…")).toBeNull();
    expect(screen.getByText("מחר פנוי")).toBeInTheDocument();
  });

  it("keeps the user's own line as written, even with a project on it", () => {
    const { container } = list([
      { role: "user", content: "🐙 *לילו*\nשלום", project: LILO },
    ]);

    const bubble = container.querySelector(".is-user .cc-msg-bubble");
    expect(bubble?.querySelector(".font-semibold")).toBeNull();
    expect(bubble).toHaveTextContent(/🐙.*לילו.*שלום/);
  });

  it("shows a hand-off still streaming as the project answering", () => {
    list([], SENT.content);

    expect(screen.getByRole("status")).toHaveTextContent("לילו עונה…");
  });
});

describe("ProjectFocusBanner", () => {
  it("names the project and how to come back to Carmen", () => {
    render(<ProjectFocusBanner project={LILO} />);

    expect(screen.getByRole("status")).toHaveTextContent("בשיחה עם לילו");
    expect(screen.getByRole("status")).toHaveTextContent('"כרמן"');
  });
});
