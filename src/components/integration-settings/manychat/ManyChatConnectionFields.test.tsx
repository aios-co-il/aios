import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ManyChatConnectionFields } from "./ManyChatConnectionFields";
import type { ManyChatIntegrationState } from "./useManyChatIntegration";

/** The form state with the given saved row. */
function state(integration: { id: string } | null): ManyChatIntegrationState {
  return {
    integration,
    isLoading: false,
    isActive: Boolean(integration),
    apiKey: "",
    setApiKey: () => undefined,
  } as unknown as ManyChatIntegrationState;
}

describe("ManyChatConnectionFields webhook URL", () => {
  it("names the saved line, so events reach only its tenant", () => {
    render(<ManyChatConnectionFields state={state({ id: "line-1" })} />);
    expect(
      screen.getByText(
        /\/functions\/v1\/manychat-webhook\?integration=line-1$/,
      ),
    ).toBeInTheDocument();
  });

  it("shows no URL before the line is saved", () => {
    render(<ManyChatConnectionFields state={state(null)} />);
    expect(screen.queryByText(/manychat-webhook/)).not.toBeInTheDocument();
    expect(
      screen.getByText("כתובת ה-Webhook תופיע אחרי שמירת ה-API Key"),
    ).toBeInTheDocument();
  });
});
