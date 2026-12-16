import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { ToolRegistryTab } from "./ToolRegistryTab";

import {
  calls,
  chain,
  addInvalidTool,
  resetRegistry,
  pauseRegistry,
} from "./ToolRegistryTab.test-fixture";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      calls.push({ op: "from", args: [table] });
      return chain();
    },
  },
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenant: { id: "tenant-1" } }),
}));
const toastError = vi.fn();
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: (m: string) => toastError(m) },
}));

/** The recorded calls of one kind. */
function callsOf(op: string) {
  return calls.filter((c) => c.op === op).map((c) => c.args);
}

describe("ToolRegistryTab", () => {
  beforeEach(() => {
    resetRegistry();
    toastError.mockReset();
  });

  it("lists tenant and global tools by category, global ones locked", async () => {
    render(withTestQuery(<ToolRegistryTab />));

    expect(await screen.findByText("שליחת אימייל")).toBeInTheDocument();
    expect(callsOf("or")).toEqual([
      ["tenant_id.eq.tenant-1,tenant_id.is.null"],
    ]);
    expect(callsOf("order")).toEqual([["category"], ["name"]]);
    expect(screen.getByText("core")).toBeInTheDocument();
    expect(screen.getByText("comms")).toBeInTheDocument();
    expect(screen.getByText("גלובלי")).toBeInTheDocument();
    expect(screen.getByText("→ send-email")).toBeInTheDocument();
    const switches = screen.getAllByRole("switch");
    expect(switches[0]).toBeDisabled();
    expect(switches[1]).not.toBeDisabled();
  });

  it("creates a tool for the current tenant", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<ToolRegistryTab />));
    await screen.findByText("שליחת אימייל");

    await user.click(screen.getByRole("button", { name: /כלי חדש/ }));
    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByPlaceholderText("send_email"),
      "new_tool",
    );
    await user.type(within(dialog).getByPlaceholderText("send-email"), "fn-x");
    await user.click(within(dialog).getByRole("button", { name: "שמור" }));

    await waitFor(() => expect(callsOf("insert")).toHaveLength(1));
    expect(callsOf("insert")[0][0]).toEqual({
      tenant_id: "tenant-1",
      name: "new_tool",
      display_name: "new_tool",
      category: "general",
      description: "",
      input_schema: { type: "object", properties: {} },
      handler_kind: "edge",
      handler_ref: "fn-x",
      requires_approval: false,
      enabled: true,
    });
  });

  it("edits a tenant tool by id and refuses bad JSON", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<ToolRegistryTab />));
    await screen.findByText("שליחת אימייל");

    const editButtons = screen
      .getAllByRole("button")
      .filter((b) =>
        b.querySelector(".lucide-pen-square, .lucide-edit, .lucide-square-pen"),
      );
    await user.click(editButtons[1]);
    const dialog = await screen.findByRole("dialog");
    const schema = within(dialog).getByDisplayValue(/"to"/);
    await user.clear(schema);
    await user.type(schema, "not json");
    await user.click(within(dialog).getByRole("button", { name: "שמור" }));
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith("Input schema אינו JSON תקין"),
    );
    expect(callsOf("update")).toHaveLength(0);

    await user.clear(schema);
    await user.click(within(dialog).getByRole("button", { name: "שמור" }));
    await waitFor(() => expect(callsOf("update")).toHaveLength(1));
    expect(callsOf("update")[0][0]).toMatchObject({
      id: "t1",
      tenant_id: "tenant-1",
      input_schema: { type: "object", properties: {} },
      handler_ref: "send-email",
    });
    expect(callsOf("eq")).toContainEqual(["id", "t1"]);
  });

  it("toggles and deletes a tenant tool", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(withTestQuery(<ToolRegistryTab />));
    await screen.findByText("שליחת אימייל");

    await user.click(screen.getAllByRole("switch")[1]);
    await waitFor(() =>
      expect(callsOf("update")).toEqual([[{ enabled: false }]]),
    );

    const deleteButtons = screen
      .getAllByRole("button")
      .filter((b) => b.querySelector(".lucide-trash2, .lucide-trash-2"));
    await user.click(deleteButtons[1]);
    await waitFor(() => expect(callsOf("delete")).toHaveLength(1));
    expect(callsOf("eq")).toContainEqual(["id", "t1"]);
  });

  it("waits for disable and refetch before repairing without re-enabling the tool", async () => {
    const user = userEvent.setup();
    addInvalidTool();
    render(withTestQuery(<ToolRegistryTab />));
    expect(await screen.findByText("הגדרת כלי לא תקינה: broken")).toBeVisible();
    const repair = screen.getByRole("button", { name: "תיקון כלי לא תקין" });
    const finishUpdate = pauseRegistry("update");
    const finishRead = pauseRegistry("read");
    const selects = callsOf("select").length;
    try {
      await user.click(
        screen.getByRole("button", { name: "השבתת כלי לא תקין" }),
      );
      expect(repair).toBeDisabled();
      await user.click(repair);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      finishUpdate();
      await waitFor(() =>
        expect(callsOf("select").length).toBeGreaterThan(selects),
      );
      expect(repair).toBeDisabled();
      finishRead();
      expect(
        await screen.findByRole("button", { name: "הכלי מושבת" }),
      ).toBeDisabled();
      await waitFor(() => expect(repair).toBeEnabled());
      await user.click(repair);
      const dialog = await screen.findByRole("dialog");
      const schema = within(dialog).getByDisplayValue(/not-a-type/);
      await user.click(within(dialog).getByRole("button", { name: "שמור" }));
      await waitFor(() => expect(toastError).toHaveBeenCalled());
      await user.clear(schema);
      await user.paste('{"type":"object","properties":{}}');
      await user.click(within(dialog).getByRole("button", { name: "שמור" }));
      await waitFor(() =>
        expect(
          screen.queryByText("הגדרת כלי לא תקינה: broken"),
        ).not.toBeInTheDocument(),
      );
      expect(screen.getByText("broken")).toBeVisible();
      expect(screen.getAllByRole("switch").at(-1)).not.toBeChecked();
      expect(callsOf("update")[1][0]).toMatchObject({
        id: "bad",
        enabled: false,
      });
      expect(callsOf("insert")).toHaveLength(0);
    } finally {
      finishUpdate();
      finishRead();
    }
  });

  it("deletes a malformed row and refetches while keeping valid rows visible", async () => {
    const user = userEvent.setup();
    addInvalidTool();
    const confirmation = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(withTestQuery(<ToolRegistryTab />));
    expect(await screen.findByText("הגדרת כלי לא תקינה: broken")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "מחיקת כלי לא תקין" }));
    await waitFor(() =>
      expect(
        screen.queryByText("הגדרת כלי לא תקינה: broken"),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByText("global_tool")).toBeVisible();
    expect(screen.getByText("send_email")).toBeVisible();
    confirmation.mockRestore();
  });
});
