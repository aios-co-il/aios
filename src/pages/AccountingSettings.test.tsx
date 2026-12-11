import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import AccountingSettings from "./AccountingSettings";

describe("AccountingSettings (Sumit)", () => {
  it("connects a new integration after the connection test", async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      toFake: ["setTimeout", "Date"],
    });
    vi.setSystemTime(new Date("2026-12-11T10:00:00Z"));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(withTestQuery(<AccountingSettings />));
    expect(await screen.findByText("לא מחובר")).toBeInTheDocument();
    expect(screen.getByText("בדוק חיבור").closest("button")).toBeDisabled();

    await user.type(screen.getByLabelText("מפתח API"), "key-1");
    await user.type(screen.getByLabelText("מזהה חברה"), "co-1");
    await user.click(screen.getByText("בדוק חיבור"));
    await act(() => vi.advanceTimersByTimeAsync(1500));

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "הגדרות האינטגרציה עודכנו בהצלחה",
      ),
    );
    expect(toast.success).toHaveBeenCalledWith("החיבור ל-Sumit הצליח!");
    expect(writes()).toMatchSnapshot();
  });

  it("saves and toggles auto sync on an existing integration", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-11T10:00:00Z"));
    backend.row = {
      id: "int-1",
      api_key: "stored-key",
      company_id: "stored-co",
      is_active: true,
      auto_sync_enabled: false,
      last_sync_at: "2026-12-10T08:00:00Z",
    };
    const user = userEvent.setup();
    render(withTestQuery(<AccountingSettings />));
    expect(await screen.findByText("מחובר")).toBeInTheDocument();
    expect(screen.getByDisplayValue("stored-co")).toBeInTheDocument();
    expect(screen.getByText(/סנכרון אחרון:/)).toBeInTheDocument();

    await user.click(screen.getByText("שמור הגדרות"));
    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1));
    await user.click(screen.getByRole("switch"));
    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(2));

    expect(writes()).toMatchSnapshot();
  });

  it("reports a failed save and goes back to integrations", async () => {
    backend.failWrites = true;
    const user = userEvent.setup();
    render(withTestQuery(<AccountingSettings />));
    await screen.findByText("לא מחובר");

    await user.click(screen.getByText("שמור הגדרות"));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "שגיאה בעדכון הגדרות האינטגרציה",
      ),
    );
    await user.click(screen.getByText("חזרה לאינטגרציות"));

    expect(navigate).toHaveBeenCalledWith("/t/acme/integrations");
  });
});

type Call = { table: string; steps: Array<Array<unknown>> };

const backend = vi.hoisted(() => ({
  row: null as Record<string, unknown> | null,
  failWrites: false,
  calls: [] as Array<{ table: string; steps: Array<Array<unknown>> }>,
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const navigate = vi.hoisted(() => vi.fn());

/** Every call except the integration read. */
function writes(): Array<Call> {
  return backend.calls.filter((call) => call.steps[0][0] !== "select");
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const call = { table, steps: [] as Array<Array<unknown>> };
      backend.calls.push(call);
      const builder = {
        select: (...a: Array<unknown>) => step(["select", ...a]),
        eq: (...a: Array<unknown>) => step(["eq", ...a]),
        update: (...a: Array<unknown>) => step(["update", ...a]),
        insert: (...a: Array<unknown>) => {
          call.steps.push(["insert", ...a]);
          return result();
        },
        maybeSingle: () => Promise.resolve({ data: backend.row, error: null }),
        then: (resolve: (v: unknown) => unknown) => result().then(resolve),
      };
      /** What a write or a plain read answers. */
      function result() {
        return Promise.resolve({
          data: backend.row,
          error: backend.failWrites ? { message: "denied" } : null,
        });
      }
      /** Records one chained call. */
      function step(entry: Array<unknown>) {
        call.steps.push(entry);
        return builder;
      }
      return builder;
    },
  },
}));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));

vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => `/t/acme/${path}` }),
}));

vi.mock("react-router-dom", () => ({ useNavigate: () => navigate }));

vi.mock("sonner", () => ({ toast }));

beforeEach(() => {
  backend.row = null;
  backend.failWrites = false;
  backend.calls = [];
  toast.success.mockClear();
  toast.error.mockClear();
  navigate.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
