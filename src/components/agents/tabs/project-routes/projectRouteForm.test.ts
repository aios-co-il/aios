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
        aliases: ["העוזר האישי", "עוזר"],
        description: null,
        cloud_session_id: "session_015S56BiWFoBLGHLp7t82RBB",
        allowed_phones: ["0521234567"],
        allowed_groups: ["120363000000000001@g.us"],
      },
    });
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
});
