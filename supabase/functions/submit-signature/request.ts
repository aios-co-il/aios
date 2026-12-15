/** The signer's request body. */
export interface SubmitSignatureBody {
  token: string;
  signatureData?: string;
  fieldValues?: Record<string, string>;
  action?: "sign" | "decline";
}

const SIGN_TOKEN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether the value is a signing token (a UUID). */
export function isSignToken(token: unknown): token is string {
  return typeof token === "string" && SIGN_TOKEN.test(token);
}

/** The signer's IP: the first forwarded hop, else Cloudflare's or the real-IP header. */
export function clientIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return (
    req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || null
  );
}
