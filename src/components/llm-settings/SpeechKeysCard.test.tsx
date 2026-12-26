import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { SpeechKeysCard } from "./SpeechKeysCard";

const state = vi.hoisted(() => ({
  writes: [] as Array<unknown>,
  filters: [] as Array<[string, string]>,
  saved: [{ id: "llm-1" }],
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: state.toastError },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      update: (row: unknown) => {
        state.writes.push(row);
        const query = {
          select: () => Promise.resolve({ data: state.saved, error: null }),
          eq: (column: string, value: string) => {
            state.filters.push([column, value]);
            return query;
          },
        };
        return query;
      },
    }),
  },
}));

const KEYS = { openai_api_key: "sk-1", elevenlabs_api_key: "xi-1" };

function renderCard(settings: Record<string, string>) {
  const integration = { id: "llm-1", settings };
  render(
    withTestQuery(<SpeechKeysCard tenantId="t1" integration={integration} />),
  );
  return screen.getByRole("switch");
}

beforeEach(() => {
  state.writes = [];
  state.filters = [];
  state.saved = [{ id: "llm-1" }];
  state.toastError.mockClear();
});

describe("SpeechKeysCard", () => {
  it("moves the org to its own keys and keeps the saved ones", async () => {
    const user = userEvent.setup();
    const toggle = renderCard(KEYS);
    expect(toggle).not.toBeChecked();

    await user.click(toggle);

    await waitFor(() =>
      expect(state.writes).toEqual([
        { settings: { ...KEYS, speech_keys: "org" } },
      ]),
    );
    expect(state.filters).toEqual([
      ["id", "llm-1"],
      ["tenant_id", "t1"],
    ]);
  });

  it("stays off until both keys are saved", () => {
    expect(renderCard({ openai_api_key: "sk-1" })).toBeDisabled();
  });

  it("can go back to the AIOS keys even when a key is gone", async () => {
    const user = userEvent.setup();
    await user.click(renderCard({ speech_keys: "org" }));
    await waitFor(() =>
      expect(state.writes).toEqual([{ settings: { speech_keys: "aios" } }]),
    );
  });

  it("says so when the keys were saved by someone else", async () => {
    state.saved = [];
    const user = userEvent.setup();
    await user.click(renderCard(KEYS));
    await waitFor(() =>
      expect(state.toastError).toHaveBeenCalledWith(
        expect.stringContaining("רק מי ששמר את המפתחות"),
      ),
    );
  });
});
