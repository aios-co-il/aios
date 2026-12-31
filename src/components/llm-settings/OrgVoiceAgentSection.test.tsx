import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { OrgVoiceAgentSection } from "./OrgVoiceAgentSection";

const state = vi.hoisted(() => ({
  preparedAt: null as string | null,
  invoke: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: state.invoke },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: state.preparedAt ? { updated_at: state.preparedAt } : null,
            error: null,
          }),
        }),
      }),
    }),
  },
}));

const REPORT = {
  openai: "not_a_key",
  elevenlabs: "ok",
  plan: { tier: "creator", used: 10, limit: 100 },
  voices: ["דלית"],
  missingVoices: ["יעל"],
  ready: true,
  problem: null,
};

async function press(name: string) {
  render(withTestQuery(<OrgVoiceAgentSection tenantId="t1" />));
  await userEvent.setup().click(await screen.findByRole("button", { name }));
}

beforeEach(() => {
  state.preparedAt = null;
  state.invoke.mockReset().mockResolvedValue({ data: REPORT, error: null });
});

describe("OrgVoiceAgentSection", () => {
  it("prepares this org's agent and shows what was found", async () => {
    await press("להכין סוכן קולי");
    expect(await screen.findByText(/קולות בסוכן: דלית/)).toBeInTheDocument();
    expect(screen.getByText(/קולות שלא נוספו: יעל/)).toBeInTheDocument();
    expect(screen.getByText(/OpenAI: מה ששמור הוא לא מפתח/)).toBeVisible();
    expect(screen.getByText(/creator, נוצלו 10 מתוך 100/)).toBeVisible();
    expect(state.invoke).toHaveBeenCalledWith("org-voice-agent", {
      body: { tenant_id: "t1" },
    });
  });

  it("says why there is no agent", async () => {
    state.invoke.mockResolvedValue({
      data: { ...REPORT, ready: false, problem: "upgrade your plan" },
      error: null,
    });
    await press("להכין סוכן קולי");
    expect(await screen.findByText(/upgrade your plan/)).toBeInTheDocument();
    expect(screen.queryByText(/קולות בסוכן/)).not.toBeInTheDocument();
  });

  it("offers an update once an agent was prepared", async () => {
    state.preparedAt = "2026-12-31T10:00:00Z";
    await press("לעדכן את הסוכן הקולי");
    expect(state.invoke).toHaveBeenCalledTimes(1);
  });

  it("shows a refused request", async () => {
    state.invoke.mockResolvedValue({ data: null, error: new Error("boom") });
    await press("להכין סוכן קולי");
    expect(await screen.findByRole("alert")).toHaveTextContent("boom");
  });
});
