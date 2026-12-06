import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BroadcastTemplates } from "./BroadcastTemplates";

vi.mock("@/hooks/useMessageTemplates", () => ({
  useMessageTemplates: () => ({
    list: {
      isLoading: false,
      data: [
        { id: "e1", name: "מייל פולואפ", channel: "email", subject: "נושא" },
        {
          id: "w1",
          name: "וואטסאפ תזכורת",
          channel: "whatsapp",
          body_text: "היי",
        },
      ],
    },
    archive: { mutate: vi.fn() },
    duplicate: { mutate: vi.fn() },
  }),
}));

vi.mock("@/components/broadcast/TemplateEditorDialog", () => ({
  TemplateEditorDialog: ({ channel }: { channel: string }) => (
    <div>עורך {channel}</div>
  ),
}));

describe("BroadcastTemplates", () => {
  it("shows only email templates on the email tab", () => {
    render(<BroadcastTemplates />);

    expect(screen.getByText("מייל פולואפ")).toBeInTheDocument();
    expect(screen.queryByText("וואטסאפ תזכורת")).not.toBeInTheDocument();
  });

  it("switches to WhatsApp templates and creates a WhatsApp template", async () => {
    const user = userEvent.setup();
    render(<BroadcastTemplates />);

    await user.click(screen.getByRole("tab", { name: /וואטסאפ/ }));
    await user.click(screen.getByRole("button", { name: /טמפלייט וואטסאפ/ }));

    expect(screen.getByText("וואטסאפ תזכורת")).toBeInTheDocument();
    expect(screen.queryByText("מייל פולואפ")).not.toBeInTheDocument();
    expect(screen.getByText("עורך whatsapp")).toBeInTheDocument();
  });
});
