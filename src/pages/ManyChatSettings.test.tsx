import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { supabase } from "@/integrations/supabase/client";
import { TENANT_INTEGRATION_PUBLIC_COLUMNS } from "@/lib/tenantIntegrationsClient";
import {
  resetRecordedBackend,
  type RecordedBackend,
} from "@/components/integration-settings/recordedSupabase.test-fixture";
import ManyChatSettings from "./ManyChatSettings";
import {
  manyChatResponder,
  runningJob,
  savedRow,
  type ManyChatBackendOptions,
} from "./ManyChatSettings.test-fixture";

const backend = vi.hoisted((): RecordedBackend => ({
  requests: [],
  respond: () => undefined,
}));
const toasts = vi.hoisted(() => [] as Array<string>);
const realtime = vi.hoisted(() => ({
  channels: [] as Array<string>,
  handler: undefined as undefined | ((payload: { new: unknown }) => void),
}));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => path }),
}));
vi.mock("@/components/forms/SyncManyChatDialog", () => ({
  SyncManyChatDialog: () => <div>sync dialog</div>,
}));
vi.mock("sonner", () => ({
  toast: {
    success: (text: string) => toasts.push(`success:${text}`),
    error: (text: string) => toasts.push(`error:${text}`),
    info: (text: string) => toasts.push(`info:${text}`),
  },
}));
vi.mock("@/integrations/supabase/client", async () => {
  const { createRecordedSupabase } =
    await import("@/components/integration-settings/recordedSupabase.test-fixture");
  return { supabase: createRecordedSupabase(backend) };
});

beforeEach(() => {
  resetRecordedBackend(backend);
  toasts.length = 0;
  realtime.channels = [];
  realtime.handler = undefined;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(supabase.auth, "getSession").mockResolvedValue({
    data: { session: { access_token: "jwt-1" } },
    error: null,
  } as never);
  const fakeChannel = {
    on: (_event: string, filter: unknown, handler: never) => {
      realtime.channels.push(JSON.stringify(filter));
      realtime.handler = handler;
      return fakeChannel;
    },
    subscribe: () => fakeChannel,
  };
  vi.spyOn(supabase, "channel").mockImplementation((name: string) => {
    realtime.channels.push(name);
    return fakeChannel as never;
  });
  vi.spyOn(supabase, "removeChannel").mockResolvedValue("ok");
});

/** Render the real page against the given backend. */
function renderPage(options: ManyChatBackendOptions) {
  backend.respond = manyChatResponder(options);
  return render(
    withTestQuery(
      <MemoryRouter>
        <ManyChatSettings />
      </MemoryRouter>,
    ),
  );
}

/** The recorded edge-function calls to one function. */
function calls(name: string) {
  return backend.requests.filter((r) => r.path === `/functions/v1/${name}`);
}

/** Open the sync tab. */
function openSyncTab() {
  fireEvent.mouseDown(screen.getByRole("tab", { name: "סנכרון לידים" }), {
    button: 0,
    ctrlKey: false,
  });
}

describe("ManyChatSettings", () => {
  it("loads the saved settings and subscribes to sync jobs", async () => {
    renderPage({ row: savedRow, toSync: 4, conflicts: 2 });
    expect(
      await screen.findByPlaceholderText("שמור (מסתיים ב-y-1)"),
    ).toBeInTheDocument();
    expect(screen.getByText("ManyChat מחובר ופעיל")).toBeInTheDocument();
    expect(screen.getByText("sync dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /הגדרות הודעת פגישה/ }));
    expect(screen.getByLabelText("שם ה-Automation Trigger")).toHaveValue(
      "booked",
    );
    expect(screen.getByDisplayValue("101")).toBeInTheDocument();
    expect(screen.getByDisplayValue("104")).toBeInTheDocument();
    expect(realtime.channels).toEqual([
      "sync-jobs-tenant-1",
      JSON.stringify({
        event: "*",
        schema: "public",
        table: "sync_jobs",
        filter: "tenant_id=eq.tenant-1",
      }),
    ]);
    await waitFor(() => expect(calls("get-manychat-tags")).toHaveLength(1));
    expect(calls("get-manychat-tags")[0].body).toEqual({
      tenantId: "tenant-1",
    });
    expect(
      backend.requests
        .filter((r) => r.path.startsWith("/rest/v1/"))
        .map((r) => `${r.method} ${r.path}`)
        .sort(),
    ).toEqual([
      "GET /rest/v1/sync_jobs?select=*&tenant_id=eq.tenant-1&job_type=eq.manychat_sync&order=created_at.desc&limit=1",
      `GET /rest/v1/tenant_integrations?select=${TENANT_INTEGRATION_PUBLIC_COLUMNS}&tenant_id=eq.tenant-1&integration_type=eq.manychat`,
      "HEAD /rest/v1/leads?select=id&tenant_id=eq.tenant-1&manychat_subscriber_id=eq.SYNC_CONFLICT",
      "HEAD /rest/v1/leads?select=id&tenant_id=eq.tenant-1&manychat_subscriber_id=is.null&phone=not.is.null",
    ]);
  });

  it("saves the key and meeting settings over the existing row", async () => {
    renderPage({ row: savedRow });
    const key = await screen.findByLabelText("API Key");
    fireEvent.change(key, { target: { value: "key-2" } });
    fireEvent.click(screen.getByRole("button", { name: "שמור הגדרות" }));
    await waitFor(() =>
      expect(toasts).toEqual(["success:הגדרות ManyChat נשמרו בהצלחה"]),
    );
    const patch = backend.requests.find((r) => r.method === "PATCH");
    expect(patch?.path).toBe("/rest/v1/tenant_integrations?id=eq.row-1");
    expect(patch?.body).toEqual({
      tenant_id: "tenant-1",
      integration_type: "manychat",
      api_key: "key-2",
      api_token_last_4: "ey-2",
      is_active: true,
      auto_sync_enabled: false,
      settings: {
        meeting_trigger_name: "booked",
        meeting_custom_fields: { meeting_date: "101", contact_name: "104" },
      },
    });
  });

  it("inserts a row when none exists, and reports a failed save", async () => {
    renderPage({});
    await screen.findByText("ManyChat לא מחובר");
    expect(screen.queryByRole("tab", { name: "סנכרון לידים" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("API Key"), {
      target: { value: "bad-key" },
    });
    backend.respond = (request) =>
      request.method === "POST"
        ? { status: 400, body: { message: "no" } }
        : { body: [] };
    fireEvent.click(screen.getByRole("button", { name: "שמור הגדרות" }));
    await waitFor(() => expect(toasts).toEqual(["error:שגיאה בשמירת ההגדרות"]));
    const post = backend.requests.find((r) => r.method === "POST");
    expect(post?.body).toMatchObject({ api_key: "bad-key", is_active: true });
  });

  it("starts a sync with the chosen reset option", async () => {
    renderPage({ row: savedRow, toSync: 4, conflicts: 2 });
    await screen.findByPlaceholderText("שמור (מסתיים ב-y-1)");
    openSyncTab();
    const start = await screen.findByRole("button", {
      name: "התחל סנכרון (4 לידים)",
    });
    expect(screen.getByText("לידים לסנכרון").previousSibling).toHaveTextContent(
      "4",
    );
    expect(screen.getByText("קונפליקטים").previousSibling).toHaveTextContent(
      "2",
    );
    fireEvent.click(screen.getByLabelText(/איפוס כל הלידים/));
    expect(start).toHaveTextContent("התחל סנכרון (איפוס 2 קונפליקטים)");
    fireEvent.click(start);
    await waitFor(() => expect(toasts).toHaveLength(1));
    expect(toasts[0]).toBe("success:הסנכרון התחיל ברקע - אפשר לסגור את הדפדפן");
    expect(calls("start-sync-job")[0].body).toEqual({
      tenantId: "tenant-1",
      tagId: 79380109,
      resetFirst: true,
    });
  });

  it("shows a running job, its log, and stops it", async () => {
    renderPage({ row: savedRow, job: runningJob, toSync: 6 });
    await screen.findByPlaceholderText("שמור (מסתיים ב-y-1)");
    openSyncTab();
    expect(await screen.findByText("רץ ברקע")).toBeInTheDocument();
    expect(screen.getByText("4 / 10")).toBeInTheDocument();
    expect(screen.getByText("נותרו 6 לידים • 1 נכשלו")).toBeInTheDocument();
    expect(screen.getByText("✗ Omer - bad phone")).toBeInTheDocument();
    expect(
      screen.getByText("⚠ bbbbbbbb - דילוג (duplicate phone...)"),
    ).toBeInTheDocument();
    expect(screen.getByText("✓ Dana → s1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "עצור סנכרון" }));
    await waitFor(() => expect(toasts).toEqual(["success:הסנכרון נעצר"]));
    expect(calls("stop-sync-job")[0].body).toEqual({
      tenantId: "tenant-1",
      jobId: "job-1",
    });
  });

  it("follows realtime job updates", async () => {
    renderPage({ row: savedRow, toSync: 6 });
    await screen.findByPlaceholderText("שמור (מסתיים ב-y-1)");
    openSyncTab();
    await screen.findByText("לידים לסנכרון");
    act(() =>
      realtime.handler?.({ new: { ...runningJob, status: "completed" } }),
    );
    expect(screen.getByText("הושלם")).toBeInTheDocument();
    expect(screen.getByText("4 / 10")).toBeInTheDocument();
  });

  it("reports an empty start without a job", async () => {
    renderPage({
      row: savedRow,
      toSync: 3,
      startReply: { message: "nothing" },
    });
    await screen.findByPlaceholderText("שמור (מסתיים ב-y-1)");
    openSyncTab();
    fireEvent.click(
      await screen.findByRole("button", { name: "התחל סנכרון (3 לידים)" }),
    );
    await waitFor(() => expect(toasts).toEqual(["info:nothing"]));
  });
});
