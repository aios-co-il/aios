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
    additional_config: googleAdsConfigSchema.optional().default({}),
    settings: googleAdsConfigSchema.optional().default({}),
    api_key: z.unknown().optional(),
  })
  .catch({ additional_config: {}, settings: {} });

/** Google Ads credentials from a tenant integration; `settings` wins over `additional_config`. */
export function googleAdsCredentials(integration: unknown): {
  refreshToken: string | undefined;
  loginCustomerId: string | number | undefined;
} {
  const { additional_config, settings, api_key } =
    googleAdsIntegrationSchema.parse(integration);
  const cfg = { ...additional_config, ...settings };
  const refreshToken = [cfg.refresh_token, api_key].find(
    (value): value is string => typeof value === "string" && value.length > 0,
  );
  const loginCustomerId = [
    cfg.login_customer_id,
    cfg.mcc_id,
    cfg.manager_id,
  ].find(
    (value): value is string | number =>
      (typeof value === "string" || typeof value === "number") &&
      Boolean(value),
  );
  return { refreshToken, loginCustomerId };
}
