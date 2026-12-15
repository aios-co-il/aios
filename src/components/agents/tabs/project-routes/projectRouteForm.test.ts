import { describe, expect, it } from "vitest";
import { draftOfForm, EMPTY_PROJECT_ROUTE_FORM } from "./projectRouteForm";

describe("draftOfForm", () => {
  it("reads lists and a cse_ id", () => {
    const result = draftOfForm({
      ...EMPTY_PROJECT_ROUTE_FORM,
      trigger_word: " PA ",
      aliases: "העוזר האישי, , עוזר",
      cloud_session_id: "cse_015S56BiWFoBLGHLp7t82RBB",
      allowed_phones: "0521234567",
      allowed_groups: ["120363000000000001@g.us"],
    });
    expect(result).toEqual({
      draft: {
        trigger_word: "PA",
        label: "PA",
        emoji: null,
        aliases: ["העוזר האישי", "עוזר"],
        description: null,
        cloud_session_id: "session_015S56BiWFoBLGHLp7t82RBB",
        claude_project_id: null,
        allowed_phones: ["0521234567"],
        allowed_groups: ["120363000000000001@g.us"],
        is_default: false,
      },
    });
  });

  it("keeps the default switch", () => {
    const result = draftOfForm({
      ...EMPTY_PROJECT_ROUTE_FORM,
      trigger_word: "לילו",
      cloud_session_id: "session_abc123",
      is_default: true,
    });

    expect("draft" in result && result.draft.is_default).toBe(true);
  });

  it("takes a claude.ai/code link as the session", () => {
    const result = draftOfForm({
      ...EMPTY_PROJECT_ROUTE_FORM,
      trigger_word: "CTO",
      cloud_session_id: "https://claude.ai/code/session_abc123?x=1",
    });
    expect("draft" in result && result.draft.cloud_session_id).toBe(
      "session_abc123",
    );
  });

  it("refuses a trigger of two words or a missing session", () => {
    expect(
      draftOfForm({
        ...EMPTY_PROJECT_ROUTE_FORM,
        trigger_word: "two words",
        cloud_session_id: "session_a",
      }),
    ).toHaveProperty("error");
    expect(
      draftOfForm({ ...EMPTY_PROJECT_ROUTE_FORM, trigger_word: "PA" }),
    ).toHaveProperty("error");
  });

  it("takes the project from a project link and refuses anything else", () => {
    const form = {
      ...EMPTY_PROJECT_ROUTE_FORM,
      trigger_word: "PA",
      cloud_session_id: "session_a1",
    };

    const linked = draftOfForm({
      ...form,
      claude_project_id:
        "https://claude.ai/code/project/chan_01Er1DCsTVZCwgU7Bb5dL46b",
    });
    const wrong = draftOfForm({ ...form, claude_project_id: "PA project" });

    expect("draft" in linked && linked.draft.claude_project_id).toBe(
      "chan_01Er1DCsTVZCwgU7Bb5dL46b",
    );
    expect(wrong).toHaveProperty("error");
  });

  it("keeps one symbol and refuses text with spaces", () => {
    const form = {
      ...EMPTY_PROJECT_ROUTE_FORM,
      trigger_word: "PA",
      cloud_session_id: "session_a1",
    };

    const symbol = draftOfForm({ ...form, emoji: " 🧭 " });
    const sentence = draftOfForm({ ...form, emoji: "the PA" });

    expect("draft" in symbol && symbol.draft.emoji).toBe("🧭");
    expect(sentence).toHaveProperty("error");
  });
});
