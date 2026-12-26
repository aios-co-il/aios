import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { TypingSuggestion } from "./TypingSuggestion";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke } },
}));

const TYPED = "שלחי את הדוך";
const FIXED = "שלחי את הדוח";

function Composer() {
  const [text, setText] = useState("");
  return (
    <>
      <input value={text} onChange={(e) => setText(e.target.value)} />
      <TypingSuggestion tenantId="org-1" text={text} onAccept={setText} />
    </>
  );
}

describe("TypingSuggestion", () => {
  beforeEach(() => {
    invoke.mockReset();
    invoke.mockResolvedValue({
      data: { enabled: true, suggestion: FIXED },
      error: null,
    });
  });

  it("offers the fix after a pause and replaces the text only on a tap", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<Composer />));
    const input = screen.getByRole("textbox");

    await user.type(input, TYPED);
    const offer = await screen.findByText(FIXED, {}, { timeout: 3_000 });
    expect(input).toHaveValue(TYPED);
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith("suggest-correction", {
      body: { text: TYPED, tenant_id: "org-1" },
    });

    await user.click(offer);
    expect(input).toHaveValue(FIXED);
    // The text the user just took is not checked again.
    await new Promise((resolve) => setTimeout(resolve, 1_200));
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it("goes away when dismissed or when the user types on", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<Composer />));

    await user.type(screen.getByRole("textbox"), TYPED);
    await screen.findByText(FIXED, {}, { timeout: 3_000 });
    await user.click(screen.getByRole("button", { name: "התעלמות מהתיקון" }));
    expect(screen.queryByText(FIXED)).not.toBeInTheDocument();

    await user.type(screen.getByRole("textbox"), " היום");
    await screen.findByText(FIXED, {}, { timeout: 3_000 });
    await user.type(screen.getByRole("textbox"), "!");
    expect(screen.queryByText(FIXED)).not.toBeInTheDocument();
  });

  it("stops sending text once the organization has no suggestions", async () => {
    invoke.mockResolvedValue({
      data: { enabled: false, suggestion: null },
      error: null,
    });
    const user = userEvent.setup();
    render(withTestQuery(<Composer />));

    await user.type(screen.getByRole("textbox"), TYPED);
    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1), {
      timeout: 3_000,
    });
    await user.type(screen.getByRole("textbox"), " ועוד משהו");
    await new Promise((resolve) => setTimeout(resolve, 1_200));
    expect(invoke).toHaveBeenCalledTimes(1);
  });
});
