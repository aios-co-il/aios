import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { ToolRegistryTab } from "./ToolRegistryTab";

type Call = { op: string; args: Array<unknown> };

const rows = [
  {
    id: "g1",
    tenant_id: null,
    name: "global_tool",
    display_name: "כלי גלובלי",
    category: "core",
    description: "shared",
    input_schema: { type: "object", properties: {} },
    handler_kind: "internal",
    handler_ref: null,
    requires_approval: true,
    enabled: true,
  },
  {
    id: "t1",
    tenant_id: "tenant-1",
    name: "send_email",
    display_name: "שליחת אימייל",
    category: "comms",
    description: "sends mail",
    input_schema: { type: "object", properties: { to: { type: "string" } } },
    handler_kind: "edge",
    handler_ref: "send-email",
    requires_approval: false,
    enabled: true,
  },
];

const calls: Array<Call> = [];

/** A PostgREST-like chain that records every call and resolves to `rows`. */
function chain(): Record<string, unknown> {
  const result = { data: rows, error: null };
  const target: Record<string, unknown> = {
    then: (resolve: (v: unknown) => unknown) => resolve(result),
  };
  for (const op of [
    "select",
    "or",
    "order",
    "insert",
    "update",
    "delete",
    "eq",
  ]) {
    target[op] = (...args: Array<unknown>) => {
      calls.push({ op, args });
      return target;
    };
  }
  return target;
}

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
    calls.length = 0;
    rows.splice(2);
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
});

it("keeps valid tools visible and offers deletion for an invalid stored definition", async () => {
  const user = userEvent.setup();
  calls.length = 0;
  rows.splice(2);
  rows.push({
    id: "bad",
    tenant_id: "tenant-1",
    name: "broken",
    display_name: "Broken tool",
    category: "comms",
    description: "",
    handler_kind: "edge",
    handler_ref: "broken",
    requires_approval: false,
    enabled: true,
    input_schema: {
      type: "not-a-type",
      properties: { to: { type: "string" } },
    },
  });
  const confirmation = vi.spyOn(window, "confirm").mockReturnValue(true);
  render(withTestQuery(<ToolRegistryTab />));

  expect(await screen.findByText("הגדרת כלי לא תקינה: broken")).toBeVisible();
  expect(screen.getByText("global_tool")).toBeVisible();
  expect(screen.getByText("send_email")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "השבתת כלי לא תקין" }));
  await waitFor(() =>
    expect(callsOf("update")).toContainEqual([{ enabled: false }]),
  );
  expect(rows[2].input_schema.type).toBe("not-a-type");
  await user.click(screen.getByRole("button", { name: "תיקון כלי לא תקין" }));
  const dialog = await screen.findByRole("dialog");
  const schema = within(dialog).getByDisplayValue(/not-a-type/);
  await user.click(within(dialog).getByRole("button", { name: "שמור" }));
  await waitFor(() => expect(toastError).toHaveBeenCalled());
  expect(callsOf("update")).toHaveLength(1);
  await user.clear(schema);
  await user.paste('{"type":"object","properties":{}}');
  await user.click(within(dialog).getByRole("button", { name: "שמור" }));
  await waitFor(() => expect(callsOf("update")).toHaveLength(2));
  expect(callsOf("update")[1][0]).toMatchObject({
    id: "bad",
    input_schema: { type: "object", properties: {} },
  });
  expect(callsOf("eq")).toContainEqual(["id", "bad"]);
  expect(callsOf("insert")).toHaveLength(0);

  await user.click(screen.getByRole("button", { name: "מחיקת כלי לא תקין" }));

  await waitFor(() => expect(callsOf("delete")).toHaveLength(1));
  expect(callsOf("eq")).toContainEqual(["id", "bad"]);
  confirmation.mockRestore();
});
