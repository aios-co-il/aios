import { z } from "npm:zod@3.25.76";

const googleAdsConfigSchema = z
  .object({
    refresh_token: z.unknown(),
    login_customer_id: z.unknown(),
    mcc_id: z.unknown(),
    manager_id: z.unknown(),
  })
  .catch({});

/** Reads the refresh token without coercing malformed settings. */
export function googleAdsRefreshToken(settings: unknown): string | undefined {
  const { refresh_token } = googleAdsConfigSchema.parse(settings);
  return typeof refresh_token === "string" ? refresh_token : undefined;
}

const googleAdsIntegrationSchema = z
  .object({
    settings: googleAdsConfigSchema.optional().default({}),
  })
  .catch({ settings: {} });

/** Google Ads credentials from a tenant integration; `api_key` holds the access token, so it is not read. */
export function googleAdsCredentials(integration: unknown): {
  refreshToken: string | undefined;
  loginCustomerId: string | number | undefined;
} {
  const { settings } = googleAdsIntegrationSchema.parse(integration);
  const refreshToken = googleAdsRefreshToken(settings) || undefined;
  const loginCustomerId = [
    settings.login_customer_id,
    settings.mcc_id,
    settings.manager_id,
  ].find(
    (value): value is string | number =>
      (typeof value === "string" || typeof value === "number") &&
      Boolean(value),
  );
  return { refreshToken, loginCustomerId };
}
