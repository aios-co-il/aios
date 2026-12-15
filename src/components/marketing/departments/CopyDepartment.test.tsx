import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ALL_CLIENTS_FILTER } from "@/components/marketing/clientFilter";
import { CopyDepartment } from "./CopyDepartment";
import userEvent from "@testing-library/user-event";
import { fixture, writes } from "./CopyDepartment.test-fixture";
import { withTestQuery } from "@/test/withTestQuery";

vi.mock("@/integrations/supabase/client", async () =>
  (await import("./CopyDepartmentFakes.test-fixture")).fakeSupabaseModule(),
);

vi.mock("sonner", async () =>
  (await import("./CopyDepartmentFakes.test-fixture")).fakeSonnerModule(),
);

vi.mock("@/components/marketing/lib/ensurePipeline", () => ({
  ensurePipelineForClient: async () => ({ id: "pipe-a" }),
}));

vi.mock("@/components/marketing/departments/copy/CopyEditor", () => ({
  CopyEditor: () => <div>עורך קופי</div>,
}));

/** Renders the department and waits for the first project to open. */
async function renderDepartment() {
  render(
    withTestQuery(
      <CopyDepartment
        clientFilter={ALL_CLIENTS_FILTER}
        tenantId="tenant-a"
        onClientChange={() => undefined}
      />,
    ),
  );
  await screen.findByText(/סוכנות צפון · חימום בע״מ · מודעות/);
}

describe("CopyDepartment", () => {
  beforeEach(() => {
    fixture.calls.length = 0;
    fixture.toasts.length = 0;
    fixture.hang.on = false;
    Object.assign(fixture.tables, JSON.parse(fixture.initial));
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-11T10:00:00Z"));
    let uuid = 0;
    vi.spyOn(crypto, "randomUUID").mockImplementation(
      () => `00000000-0000-4000-8000-${String(++uuid).padStart(12, "0")}`,
    );
  });

  it("lists projects and shows the selected project's concepts and variations", async () => {
    await renderDepartment();
    expect(screen.getAllByText("פרויקט שני").length).toBeGreaterThan(0);
    expect(screen.getAllByText("שקט").length).toBeGreaterThan(0);
    expect(screen.getAllByText("חום").length).toBeGreaterThan(0);
    expect(screen.getByText(/מסמך קופי מלא/)).toBeInTheDocument();
    expect(writes()).toEqual([]);
  });

  it("sends a prompt to Carmen and saves the returned copy", async () => {
    const user = userEvent.setup();
    await renderDepartment();
    await user.type(
      screen.getByPlaceholderText("מה לשנות בקופי?"),
      "קצר יותר{Enter}",
    );
    await waitFor(() => expect(writes()).toHaveLength(3));
    const [call, save, asset] = writes() as Array<Record<string, unknown>>;
    expect(call.invoke).toBe("run-ai-agent");
    expect(call.body).toMatchObject({
      tenant_id: "tenant-a",
      client_id: "client-a",
      task_mode: "copywriting",
      task_skills: ["copywriter"],
    });
    expect(
      String((call.body as { command_text: string }).command_text),
    ).toContain("בקשת המשתמש:\nקצר יותר");
    expect(save).toMatchObject({ table: "marketing_work_items" });
    expect(asset).toMatchObject({ table: "marketing_assets" });
  });

  it("generates concepts and copy for a concept", async () => {
    const user = userEvent.setup();
    await renderDepartment();
    await user.click(screen.getByRole("button", { name: /עוד קונספטים/ }));
    await waitFor(() => expect(writes()).toHaveLength(3));
    await user.click(
      screen.getAllByRole("button", { name: /עוד קופי|צור קופי/ })[0],
    );
    await waitFor(() => expect(writes()).toHaveLength(6));
    const invokes = writes().filter(
      (call) => (call as { invoke?: string }).invoke,
    );
    expect(invokes).toHaveLength(2);
  });

  it("approves, deletes and hands off", async () => {
    const user = userEvent.setup();
    await renderDepartment();
    await user.click(screen.getAllByRole("button", { name: "אשר קונספט" })[0]);
    await waitFor(() => expect(writes()).toHaveLength(1));
    await user.click(screen.getAllByRole("button", { name: "אשר וריאציה" })[0]);
    await waitFor(() => expect(writes()).toHaveLength(2));
    await screen.findByRole("button", { name: "בטל אישור וריאציה" });
    await user.click(screen.getByRole("button", { name: /מחק קונספט חום/ }));
    await waitFor(() => expect(writes()).toHaveLength(3));
    await user.click(screen.getByRole("button", { name: /לקריאייטיב/ }));
    await waitFor(() =>
      expect(fixture.toasts).toContain("success: נוצר פרויקט קריאייטיב «חדש»"),
    );
  });

  it("renames and deletes a project from the sidebar", async () => {
    const user = userEvent.setup();
    await renderDepartment();
    await user.click(screen.getAllByTitle("עריכת שם")[1]);
    const input = screen.getByDisplayValue("פרויקט שני");
    await user.clear(input);
    await user.type(input, "שם חדש{Enter}");
    await waitFor(() => expect(writes()).toHaveLength(1));
    await user.click(screen.getAllByTitle("מחיקת פרויקט")[1]);
    await user.click(await screen.findByRole("button", { name: "מחק" }));
    await waitFor(() => expect(writes()).toHaveLength(3));
  });

  it("cancels concept and copy generation, and drops it on a project switch", async () => {
    const user = userEvent.setup();
    await renderDepartment();
    fixture.hang.on = true;
    await user.click(screen.getByRole("button", { name: /עוד קונספטים/ }));
    await user.click(await screen.findByRole("button", { name: "בטל" }));
    await waitFor(() =>
      expect(fixture.toasts).toEqual(["message: יצירת הקונספטים בוטלה"]),
    );
    await user.click(
      screen.getAllByRole("button", { name: /עוד קופי|צור קופי/ })[0],
    );
    await user.click(
      await screen.findByRole("button", { name: /כותבת 2 וריאציות/ }),
    );
    await waitFor(() =>
      expect(fixture.toasts).toContain("message: כתיבת הקופי בוטלה"),
    );
    await user.click(
      screen.getAllByRole("button", { name: /עוד קופי|צור קופי/ })[0],
    );
    await user.click(screen.getAllByTitle("פרויקט שני")[0]);
    await screen.findByText(/לא משויך ללקוח/);
    expect(fixture.toasts).toHaveLength(2);
  });
});
