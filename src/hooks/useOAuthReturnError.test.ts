import { describe, expect, it } from "vitest";
import { oauthReturnErrorMessage } from "./useOAuthReturnError";

describe("oauthReturnErrorMessage", () => {
  it("is null without an error", () => {
    expect(oauthReturnErrorMessage("?code=abc", "")).toBeNull();
  });

  it("names the admin-approval case from the query", () => {
    const search =
      "?error=access_denied&error_description=AADSTS65001%3A+consent+required";

    expect(oauthReturnErrorMessage(search, "")).toBe(
      "הארגון שלכם דורש אישור של מנהל המערכת ב-Microsoft 365 לפני ההתחברות.",
    );
  });

  it("reads the provider description from the fragment", () => {
    const hash = "#error=server_error&error_description=Unable+to+exchange";

    expect(oauthReturnErrorMessage("", hash)).toBe(
      "ההתחברות לא הושלמה: Unable to exchange",
    );
  });

  it("falls back to a generic text without a description", () => {
    expect(oauthReturnErrorMessage("?error=access_denied", "")).toBe(
      "ההתחברות לא הושלמה.",
    );
  });
});
