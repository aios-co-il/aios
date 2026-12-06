import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SignerNames } from "./SignerNames";

describe("SignerNames", () => {
  it("lists each recipient and marks the one who signed", () => {
    render(
      <SignerNames
        signers={[
          { name: "דני כהן", signed_at: "2026-11-25T11:04:00Z" },
          { name: "רעיה לוי", signed_at: null },
        ]}
      />,
    );

    expect(screen.getByText("דני כהן")).toBeInTheDocument();
    expect(screen.getByText("רעיה לוי")).toBeInTheDocument();
    expect(screen.getAllByLabelText("חתם")).toHaveLength(1);
  });

  it("shows a dash when the document has no recipients", () => {
    render(<SignerNames signers={[]} />);

    expect(screen.getByText("—")).toBeInTheDocument();
  });
});
