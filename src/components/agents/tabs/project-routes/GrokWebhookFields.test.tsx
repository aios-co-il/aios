import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GrokWebhookFields } from "./GrokWebhookFields";

function showWithUrl(url: string) {
  render(
    <GrokWebhookFields
      idPrefix="owner"
      form={{
        grok_webhook_url: url,
        grok_webhook_auth: "",
        grok_webhook_signature_header: "",
        grok_webhook_secret: "",
      }}
      secretLast4={null}
      onChange={vi.fn()}
    />,
  );
}

describe("GrokWebhookFields", () => {
  it("points a pasted Claude routine address to the org Claude card", () => {
    showWithUrl(
      " https://api.anthropic.com/v1/claude_code/routines/trig_1/fire",
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Claude של הארגון בוואטסאפ",
    );
  });

  it("shows no notice for a Grok address or an empty field", () => {
    showWithUrl("https://api2.cursor.sh/automations/webhook/1");
    showWithUrl("");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
