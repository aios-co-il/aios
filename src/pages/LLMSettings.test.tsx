import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import LLMSettings from "./LLMSettings";

const OPENAI_KEY = `sk-proj-${"a".repeat(40)}`;
const ELEVENLABS_KEY = `sk_${"b".repeat(48)}`;

const state = vi.hoisted(() => ({
  update: vi.fn(),
  toast: vi.fn(),
  settings: {} as Record<string, string>,
}));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "t1" }),
}));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: "u1" }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => path }),
}));
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: state.toast }),
}));
vi.mock("@/components/ai-usage/AiUsageCard", () => ({
  AiUsageCard: () => null,
}));
vi.mock("@/components/llm-settings/updateLlmSettings", () => ({
  updateLlmSettings: state.update,
}));
vi.mock("@/integrations/supabase/client", () => {
  const query = {
    select: () => query,
    eq: () => query,
    order: () => query,
    limit: () => query,
    maybeSingle: async () => ({
      data: { id: "llm-1", user_id: "u1", settings: state.settings },
      error: null,
    }),
  };
  return { supabase: { from: () => query } };
});

async function renderScreen() {
  const user = userEvent.setup();
  render(
    withTestQuery(
      <MemoryRouter>
        <LLMSettings />
      </MemoryRouter>,
    ),
  );
  await screen.findAllByLabelText("מפתח API");
  const fields = screen.getAllByLabelText<HTMLInputElement>("מפתח API");
  function field(key: string) {
    const found = fields.find((input) => input.id === key);
    if (!found) {
      throw new Error(`no field ${key}`);
    }
    return found;
  }
  function save() {
    return user.click(screen.getByRole("button", { name: /שמור מפתחות/ }));
  }
  return { user, field, save };
}

beforeEach(() => {
  state.update.mockReset().mockResolvedValue(undefined);
  state.toast.mockClear();
  state.settings = {};
});

describe("LLMSettings", () => {
  it("saves nothing when a field holds a value that isn't that provider's key", async () => {
    const { user, field, save } = await renderScreen();
    await user.type(field("openai_api_key"), "filled-in1");
    await user.type(field("elevenlabs_api_key"), ELEVENLABS_KEY);
    await save();

    await waitFor(() =>
      expect(state.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          variant: "destructive",
          description: expect.stringContaining("OpenAI (GPT)"),
        }),
      ),
    );
    expect(state.update).not.toHaveBeenCalled();
  });

  it("saves only the keys that were typed", async () => {
    const { user, field, save } = await renderScreen();
    await user.type(field("openai_api_key"), ` ${OPENAI_KEY} `);
    await user.type(field("elevenlabs_api_key"), ELEVENLABS_KEY);
    await save();

    await waitFor(() => expect(state.update).toHaveBeenCalledTimes(1));
    expect(state.update.mock.calls[0].slice(0, 3)).toEqual([
      "t1",
      "llm-1",
      { openai_api_key: OPENAI_KEY, elevenlabs_api_key: ELEVENLABS_KEY },
    ]);
  });

  it("asks the browser not to autofill the key fields", async () => {
    const { field } = await renderScreen();
    expect(field("openai_api_key")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
  });

  it("doesn't call a saved value connected when it can't be a key, nor show its end", async () => {
    state.settings = {
      openai_api_key: "filled-in1",
      elevenlabs_api_key: ELEVENLABS_KEY,
    };
    const { field } = await renderScreen();
    expect(screen.getAllByText("מחובר")).toHaveLength(1);
    expect(field("openai_api_key").placeholder).toBe("sk-...");
    expect(field("elevenlabs_api_key").placeholder).toContain("bbbb");
  });
});
