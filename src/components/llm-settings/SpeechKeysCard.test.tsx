import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { SpeechKeysCard } from "./SpeechKeysCard";

const state = vi.hoisted(() => ({
  update: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: state.toastError },
}));

vi.mock("./updateLlmSettings", () => ({ updateLlmSettings: state.update }));

const KEYS = { openai_api_key: "sk-1", elevenlabs_api_key: "xi-1" };

function renderCard(settings: Record<string, string>) {
  const integration = { id: "llm-1", settings };
  render(
    withTestQuery(<SpeechKeysCard tenantId="t1" integration={integration} />),
  );
  return screen.getByRole("switch");
}

beforeEach(() => {
  state.update.mockReset().mockResolvedValue(undefined);
  state.toastError.mockClear();
});

describe("SpeechKeysCard", () => {
  it("moves the org to its own keys, writing only the switch", async () => {
    const user = userEvent.setup();
    const toggle = renderCard(KEYS);
    expect(toggle).not.toBeChecked();

    await user.click(toggle);

    await waitFor(() =>
      expect(state.update).toHaveBeenCalledWith("t1", "llm-1", {
        speech_keys: "org",
      }),
    );
  });

  it("stays off until both keys are saved", () => {
    expect(renderCard({ openai_api_key: "sk-1" })).toBeDisabled();
  });

  it("can go back to the AIOS keys even when a key is gone", async () => {
    const user = userEvent.setup();
    await user.click(renderCard({ speech_keys: "org" }));
    await waitFor(() =>
      expect(state.update).toHaveBeenCalledWith("t1", "llm-1", {
        speech_keys: "aios",
      }),
    );
  });

  it("says why a save failed", async () => {
    state.update.mockRejectedValue(new Error("אין הרשאה"));
    const user = userEvent.setup();
    await user.click(renderCard(KEYS));
    await waitFor(() =>
      expect(state.toastError).toHaveBeenCalledWith("השמירה נכשלה: אין הרשאה"),
    );
  });
});
