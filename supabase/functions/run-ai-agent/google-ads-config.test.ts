import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import {
  googleAdsCredentials,
  googleAdsRefreshToken,
} from "./google-ads-config.ts";

Deno.test(
  "Google Ads credentials prefer settings over additional_config",
  () => {
    assertEquals<unknown>(
      googleAdsCredentials({
        additional_config: { refresh_token: "old", mcc_id: "1-2" },
        settings: { refresh_token: "new" },
        api_key: "key",
      }),
      { refreshToken: "new", loginCustomerId: "1-2" },
    );
    assertEquals<unknown>(
      googleAdsCredentials({ api_key: "key", settings: "x" }),
      {
        refreshToken: "key",
        loginCustomerId: undefined,
      },
    );
    assertEquals<unknown>(googleAdsCredentials(null), {
      refreshToken: undefined,
      loginCustomerId: undefined,
    });
    assertStrictEquals(googleAdsRefreshToken({ refresh_token: "t" }), "t");
    assertStrictEquals(googleAdsRefreshToken(null), undefined);
  },
);
