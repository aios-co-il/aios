/** The wa-gateway-sso response: the module address with a one-time sign-in token, or an error code. */
export type SsoResponse = { url: string } | { error: string };
