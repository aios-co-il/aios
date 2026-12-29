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
    api_key: z.unknown().optional(),
  })
  .catch({ settings: {} });

/** Google Ads credentials from a tenant integration; the refresh token in `settings` wins over `api_key`. */
export function googleAdsCredentials(integration: unknown): {
  refreshToken: string | undefined;
  loginCustomerId: string | number | undefined;
} {
  const { settings, api_key } = googleAdsIntegrationSchema.parse(integration);
  const refreshToken = [settings.refresh_token, api_key].find(
    (value): value is string => typeof value === "string" && value.length > 0,
  );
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
