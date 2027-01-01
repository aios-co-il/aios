import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { OrgKeySourceCard } from "./OrgKeySourceCard";

const state = vi.hoisted(() => ({
  source: null as string | null,
  superAdmin: true,
  asked: [] as Array<string>,
  upsert: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: state.toastError },
}));

vi.mock("./OrgVoiceAgentSection", () => ({
  OrgVoiceAgentSection: () => <p>voice agent</p>,
}));

vi.mock("./OrgAppVoiceSwitch", () => ({
  OrgAppVoiceSwitch: () => <p>app voice</p>,
}));

vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: () => ({ isSuperAdmin: state.superAdmin }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: (column: string, value: string) => {
          state.asked.push(`${column}=${value}`);
          return {
            maybeSingle: async () => ({
              data: state.source ? { key_source: state.source } : null,
              error: null,
            }),
          };
        },
      }),
      upsert: state.upsert,
    }),
  },
}));

const AIOS = "המפתחות של מרקטינג קפטן";
const OWN = "המפתחות של הארגון";

async function renderCard(settings: Record<string, string> = {}) {
  render(withTestQuery(<OrgKeySourceCard tenantId="t1" settings={settings} />));
  return {
    aios: await screen.findByRole("radio", { name: AIOS }),
    own: screen.getByRole("radio", { name: OWN }),
  };
}

beforeEach(() => {
  state.source = null;
  state.superAdmin = true;
  state.asked = [];
  state.upsert.mockReset().mockResolvedValue({ error: null });
  state.toastError.mockClear();
});

describe("OrgKeySourceCard", () => {
  it("shows the org's choice, or that nobody chose", async () => {
    const { aios, own } = await renderCard();
    expect(aios).not.toBeChecked();
    expect(own).not.toBeChecked();
    expect(screen.getByText(/טרם נבחר/)).toBeInTheDocument();
    expect(state.asked).toEqual(["tenant_id=t1"]);
  });

  it("a super admin puts this org on the other keys", async () => {
    state.source = "aios";
    const user = userEvent.setup();
    const { aios, own } = await renderCard();
    expect(aios).toBeChecked();
    expect(screen.getByText("app voice")).toBeInTheDocument();

    await user.click(own);

    await waitFor(() =>
      expect(state.upsert).toHaveBeenCalledWith({
        tenant_id: "t1",
        key_source: "org",
      }),
    );
  });

  it("anyone else only sees it", async () => {
    state.superAdmin = false;
    state.source = "aios";
    const { aios, own } = await renderCard();
    expect(aios).toBeDisabled();
    expect(own).toBeDisabled();
    expect(screen.queryByText("app voice")).not.toBeInTheDocument();
    expect(screen.queryByText("voice agent")).not.toBeInTheDocument();
  });

  it("names the keys an org on its own keys is missing", async () => {
    state.source = "org";
    await renderCard({ openai_api_key: "sk" });
    expect(screen.getByText("חסר בארגון מפתח ElevenLabs.")).toBeInTheDocument();
  });

  it("says why a save failed", async () => {
    state.upsert.mockResolvedValue({ error: new Error("אין הרשאה") });
    const user = userEvent.setup();
    await user.click((await renderCard()).aios);
    await waitFor(() =>
      expect(state.toastError).toHaveBeenCalledWith("השמירה נכשלה: אין הרשאה"),
    );
  });
});
