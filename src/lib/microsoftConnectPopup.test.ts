import { describe, expect, it } from "vitest";
import {
  createPkce,
  type MicrosoftConnectAttempt,
  microsoftConnectAttempt,
  microsoftPopupResult,
} from "./microsoftConnectPopup";

const CALLBACK_ORIGIN = "https://project.supabase.co";

const ATTEMPT: MicrosoftConnectAttempt = {
  codeVerifier: "verifier",
  state: "the-state",
  callbackOrigin: CALLBACK_ORIGIN,
};

function message(data: unknown, origin = CALLBACK_ORIGIN) {
  return new MessageEvent("message", { data, origin });
}

describe("createPkce", () => {
  it("makes a 43-character verifier and challenge", async () => {
    const { codeVerifier, codeChallenge } = await createPkce();
    expect(codeVerifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(codeChallenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});

describe("microsoftConnectAttempt", () => {
  it("takes the state and the callback origin from the consent URL", () => {
    const authUrl = new URL(
      "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    );
    authUrl.searchParams.set(
      "redirect_uri",
      `${CALLBACK_ORIGIN}/functions/v1/microsoft-auth`,
    );
    authUrl.searchParams.set("state", "the-state");
    expect(microsoftConnectAttempt(authUrl.toString(), "verifier")).toEqual(
      ATTEMPT,
    );
  });
});

describe("microsoftPopupResult", () => {
  it("returns the code of this attempt", () => {
    const event = message({
      type: "microsoft_connect_code",
      code: "the-code",
      state: "the-state",
    });
    expect(microsoftPopupResult(event, ATTEMPT)).toEqual({ code: "the-code" });
  });

  it("ignores a message from another origin", () => {
    const event = message(
      { type: "microsoft_connect_code", code: "c", state: "the-state" },
      "https://evil.example",
    );
    expect(microsoftPopupResult(event, ATTEMPT)).toBeNull();
  });

  it("ignores a message for another attempt", () => {
    const event = message({
      type: "microsoft_connect_code",
      code: "c",
      state: "other-state",
    });
    expect(microsoftPopupResult(event, ATTEMPT)).toBeNull();
  });

  it("names the admin-consent case", () => {
    const event = message({
      type: "microsoft_connect_error",
      state: "the-state",
      error: "admin_consent_required",
    });
    expect(microsoftPopupResult(event, ATTEMPT)).toEqual({
      errorText:
        "הארגון שלכם דורש אישור מנהל מערכת ב-Microsoft 365 לפני החיבור.",
    });
  });
});
