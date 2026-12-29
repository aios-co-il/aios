import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import {
  googleAdsCredentials,
  googleAdsRefreshToken,
} from "./google-ads-config.ts";

describe("googleAdsCredentials", () => {
  it("reads the refresh token and the manager account from settings", () => {
    assertEquals<unknown>(
      googleAdsCredentials({
        settings: { refresh_token: "new", mcc_id: "1-2" },
        api_key: "key",
      }),
      { refreshToken: "new", loginCustomerId: "1-2" },
    );
  });

  it("never offers the access token in api_key as a refresh token", () => {
    assertEquals<unknown>(
      googleAdsCredentials({ api_key: "key", settings: "x" }),
      { refreshToken: undefined, loginCustomerId: undefined },
    );
  });

  it("finds nothing without a connection", () => {
    assertEquals<unknown>(googleAdsCredentials(null), {
      refreshToken: undefined,
      loginCustomerId: undefined,
    });
  });
});

describe("googleAdsRefreshToken", () => {
  it("reads the token, or nothing from missing settings", () => {
    assertStrictEquals(googleAdsRefreshToken({ refresh_token: "t" }), "t");
    assertStrictEquals(googleAdsRefreshToken(null), undefined);
  });
});
