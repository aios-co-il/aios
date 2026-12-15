import { beforeEach, describe, expect, it, vi } from "vitest";
import { fixture, writes } from "./CreativeDepartment.test-fixture";
import { render, screen, waitFor, within } from "@testing-library/react";
import { CreativeDepartment } from "./CreativeDepartment";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import userEvent from "@testing-library/user-event";
import { withTestQuery } from "@/test/withTestQuery";

vi.mock("@/integrations/supabase/client", async () =>
  (await import("./CreativeDepartmentFakes.test-fixture")).fakeSupabaseModule(),
);

vi.mock("sonner", async () =>
  (await import("./CreativeDepartmentFakes.test-fixture")).fakeSonnerModule(),
);

vi.mock("@/components/marketing/lib/ensurePipeline", () => ({
  ensurePipelineForClient: async () => ({ id: "pipe-a" }),
}));

vi.mock("@/components/marketing/ClientSelector", () => ({
  ClientSelector: ({ value }: { value: string | null }) => (
    <div>לקוח: {value ?? "כללי"}</div>
  ),
}));

/** Renders the department for a client and opens the new-project dialog. */
async function openNewProject(user: ReturnType<typeof userEvent.setup>) {
  render(
    withTestQuery(
      <CreativeDepartment clientFilter="client-a" tenantId="tenant-a" />,
    ),
  );
  await user.click((await screen.findAllByTitle("פרויקט חדש"))[0]);
  await screen.findByText("פרויקט קריאייטיב חדש");
}

/** Resets the fake backend, clock, random ids and pointer stubs before each scenario. */
function resetScenario() {
  stubRadixPointer();
  fixture.calls.length = 0;
  fixture.toasts.length = 0;
  Object.assign(fixture.tables, JSON.parse(fixture.initial));
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T10:00:00Z"));
  let uuid = 0;
  vi.spyOn(crypto, "randomUUID").mockImplementation(
    () => `00000000-0000-4000-8000-${String(++uuid).padStart(12, "0")}`,
  );
}

describe("CreativeDepartment new project dialog", () => {
  beforeEach(resetScenario);

  it("creates a static project from a manual brief", async () => {
    const user = userEvent.setup();
    await openNewProject(user);
    fixture.calls.length = 0;
    await user.type(
      screen.getByPlaceholderText("לדוגמה: מודעת השקה לפייסבוק"),
      "מודעת חורף",
    );
    await user.type(
      screen.getByPlaceholderText("מטרה, קהל, סגנון, רפרנסים, מגבלות"),
      "בריף ידני",
    );
    await user.click(
      screen.getByRole("button", { name: /הכנס למחלקת קריאייטיב/ }),
    );
    await waitFor(() =>
      expect(fixture.toasts).toContain(
        "success: הפרויקט נכנס למחלקת הקריאייטיב",
      ),
    );
    const [insert] = writes() as Array<{
      chain: Array<[string, Array<unknown>]>;
    }>;
    expect(insert.chain[0]).toEqual([
      "insert",
      [
        {
          tenant_id: "tenant-a",
          client_id: "client-a",
          pipeline_id: "pipe-a",
          current_stage_id: "stage-creative",
          title: "מודעת חורף",
          status: "draft",
          target_channel: "creative",
          payload: {
            brief_text: "בריף ידני",
            copy_text: undefined,
            format: "1:1",
            project_type: "static",
            visual_style: expect.any(String),
            department: "creative",
            intake_source: "manual",
          },
        },
      ],
    ]);
  });

  it("creates a video project with a first storyboard frame", async () => {
    const user = userEvent.setup();
    await openNewProject(user);
    fixture.calls.length = 0;
    await user.type(
      screen.getByPlaceholderText("לדוגמה: מודעת השקה לפייסבוק"),
      "סרטון",
    );
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getAllByRole("combobox")[0]);
    await user.click(await screen.findByRole("option", { name: /וידאו/ }));
    await user.click(
      screen.getByRole("button", { name: /הכנס למחלקת קריאייטיב/ }),
    );
    await waitFor(() =>
      expect(fixture.toasts).toContain(
        "success: הפרויקט נכנס למחלקת הקריאייטיב",
      ),
    );
    const [insert, storyboard] = writes() as Array<Record<string, unknown>>;
    expect(JSON.stringify(insert)).toContain('"format":"9:16"');
    expect(JSON.stringify(insert)).toContain('"target_channel":"video"');
    expect(storyboard).toMatchObject({ rpc: "save_video_storyboard" });
  });

  it("creates a project linked to an existing copy project", async () => {
    const user = userEvent.setup();
    await openNewProject(user);
    fixture.calls.length = 0;
    await user.click(screen.getByRole("tab", { name: "מפרויקט קיים בקופי" }));
    await user.click(await screen.findByRole("button", { name: /קופי חורף/ }));
    await waitFor(() =>
      expect(
        screen.getByPlaceholderText("לדוגמה: מודעת השקה לפייסבוק"),
      ).toHaveValue("קופי חורף"),
    );
    await user.click(
      screen.getByRole("button", { name: /צור קריאייטיב מקופי קיים/ }),
    );
    await waitFor(() =>
      expect(fixture.toasts).toContain(
        "success: פרויקט קריאייטיב נוצר ושויך לקופי הקיים",
      ),
    );
    const [insert, stamp] = writes() as Array<Record<string, unknown>>;
    expect(JSON.stringify(insert)).toContain('"intake_source":"copy_link"');
    expect(JSON.stringify(stamp)).toContain('"copy-a"');
  });
});

describe("CreativeDepartment workspace", () => {
  beforeEach(resetScenario);

  it("loads a static project and switches to a video project and its panels", async () => {
    const user = userEvent.setup();
    render(
      withTestQuery(
        <CreativeDepartment clientFilter="client-a" tenantId="tenant-a" />,
      ),
    );
    expect((await screen.findAllByText("מודעת סטטי")).length).toBeGreaterThan(
      0,
    );
    await user.click(screen.getByRole("button", { name: "עוד פעולות" }));
    await screen.findByText("מחק פרויקט");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: /צור וריאציות/ }));
    await screen.findByText("וריאציה אחת");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "מקורות ומותג" }));
    await user.keyboard("{Escape}");
    await user.click(
      await screen.findByRole("button", { name: "גרסאות והערות" }),
    );
    await user.click(await screen.findByText("בריף, קופי וקונספטים"));
    await user.click(await screen.findByText(/גרסאות ישנות/));
    await screen.findByText("קונספט א");
    await user.keyboard("{Escape}");
    await user.click(await screen.findByRole("button", { name: "פרויקטים" }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByTitle("סרטון חורף"));
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: "סצנה" }).length,
      ).toBeGreaterThan(0),
    );
    expect(writes()).toEqual([
      {
        invoke: "cursor-generate-creative",
        body: { action: "status", tenant_id: "tenant-a" },
      },
    ]);
  });
});
