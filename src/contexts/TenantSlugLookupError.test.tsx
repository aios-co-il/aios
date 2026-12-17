import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TenantSlugLookupError } from "./TenantSlugLookupError";

describe("TenantSlugLookupError", () => {
  it("shows a spinner while retrying", () => {
    render(<TenantSlugLookupError onRetry={vi.fn()} retrying />);

    expect(screen.getByRole("status", { name: "טוען" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ניסיון חוזר" })).toBeDisabled();
  });
});
