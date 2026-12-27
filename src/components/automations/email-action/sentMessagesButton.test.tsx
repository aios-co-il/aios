import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { EmailActionConfig } from "../EmailActionConfig";

vi.mock("./SenderAddress", () => ({ SenderAddress: () => null }));
vi.mock("../email-recipients/EmailRecipientsListEditor", () => ({
  EmailRecipientsListEditor: () => null,
}));
vi.mock("../EmailWebhookMappingPanel", () => ({
  EmailWebhookMappingPanel: () => null,
}));

it("adds the sent messages variable to the email body", () => {
  const onConfigChange = vi.fn();
  render(
    <EmailActionConfig
      configuration={{ body_template: "היי " }}
      availableFields={[]}
      tenantId="t1"
      onConfigChange={onConfigChange}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /תוכן ההודעות שנשלחו/ }));
  expect(onConfigChange).toHaveBeenCalledWith(
    "body_template",
    "היי {{sent_messages}}",
  );
});
