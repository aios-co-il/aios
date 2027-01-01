import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { OrgAppVoiceSwitch } from "./OrgAppVoiceSwitch";

const state = vi.hoisted(() => ({
  open: true,
  saveError: null as Error | null,
  saved: [] as Array<unknown>,
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: state.toastError },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () => ({
            data: { aios_app_voice: state.open },
            error: null,
          }),
        }),
      }),
      update: (row: unknown) => ({
        eq: (column: string, value: string) => ({
          select: () => ({
            single: async () => {
              state.saved.push([row, column, value]);
              return { data: null, error: state.saveError };
            },
          }),
        }),
      }),
    }),
  },
}));

async function press() {
  render(withTestQuery(<OrgAppVoiceSwitch tenantId="t1" />));
  const control = screen.getByRole("switch");
  await waitFor(() => expect(control).toBeEnabled());
  expect(control).toBeChecked();
  await userEvent.click(control);
}

beforeEach(() => {
  state.saveError = null;
  state.saved = [];
  state.toastError.mockClear();
});

describe("OrgAppVoiceSwitch", () => {
  it("closes voice in the app for this org only", async () => {
    await press();
    await waitFor(() =>
      expect(state.saved).toEqual([
        [{ aios_app_voice: false }, "tenant_id", "t1"],
      ]),
    );
  });

  it("says why a save failed", async () => {
    state.saveError = new Error("אין הרשאה");
    await press();
    await waitFor(() =>
      expect(state.toastError).toHaveBeenCalledWith("השמירה נכשלה: אין הרשאה"),
    );
  });
});
