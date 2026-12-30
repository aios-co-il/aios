import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DeliveryIndicator } from "./DeliveryIndicator";

describe("DeliveryIndicator", () => {
  it("shows a waiting mark until the line sends the message", () => {
    const { rerender } = render(
      <DeliveryIndicator providerData={{ paced: true }} />,
    );
    expect(screen.getByLabelText("ממתינה לתור בקו")).toBeInTheDocument();

    rerender(
      <DeliveryIndicator
        providerData={{ paced: true, delivery_status: "sent" }}
      />,
    );
    expect(screen.getByLabelText("נשלחה")).toBeInTheDocument();
    expect(screen.queryByLabelText("ממתינה לתור בקו")).toBeNull();
  });

  it("shows why a message failed", () => {
    render(
      <DeliveryIndicator
        providerData={{
          paced: true,
          delivery_status: "failed",
          delivery_error: { message: "line disconnected" },
        }}
      />,
    );
    expect(screen.getByTitle("נכשלה: line disconnected")).toBeInTheDocument();
  });

  it("shows nothing when the provider reported nothing", () => {
    const { container } = render(<DeliveryIndicator providerData={{}} />);
    expect(container).toBeEmptyDOMElement();
  });
});
