import {
  resolveSignatureEmailColors,
  type SignatureEmailColors,
} from "../signature-email-template.ts";

const DEFAULT_BASE_URL = Deno.env.get("APP_BASE_URL") ?? "https://aios.co.il";

export type SigningEmailHtmlOptions = {
  recipientName: string;
  documentTitle: string;
  signingUrl: string;
  senderName?: string;
  logoUrl?: string | null;
  bodyText?: string | null;
  headline?: string;
  colors?: Partial<SignatureEmailColors> | null;
};

/** The origin of the app link base, or the default app address. */
export function safeOrigin(baseUrl?: string): string {
  const fallback = DEFAULT_BASE_URL;
  if (!baseUrl) {
    return fallback;
  }
  try {
    return new URL(baseUrl).origin;
  } catch {
    return baseUrl.split("/").slice(0, 3).join("/");
  }
}

/** Only http(s) image URLs are embedded in the signing email. */
export function safeLogoUrl(url?: string | null): string | null {
  if (!url?.trim()) {
    return null;
  }
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * The signing email: the tenant's header and logo, a greeting, the custom
 * body (or a default line naming the sender and document) and, when there is
 * a signing link, its button.
 */
export function buildSigningEmailHtml(opts: SigningEmailHtmlOptions): string {
  const colors = resolveSignatureEmailColors(opts.colors);
  const recipientName = escapeHtml(opts.recipientName);
  const documentTitle = escapeHtml(opts.documentTitle);
  const signingUrl = escapeHtml(opts.signingUrl);
  const senderName = opts.senderName ? escapeHtml(opts.senderName) : "";
  const logoUrl = safeLogoUrl(opts.logoUrl);
  const logo = logoUrl
    ? `<img src="${escapeHtml(logoUrl)}" alt="" width="140" style="display:block;margin:0 auto 16px;max-width:160px;height:auto;border:0;" />`
    : "";
  const customBody = opts.bodyText?.trim()
    ? `<p style="font-size:15px;color:${colors.textColor};line-height:1.6;margin:0 0 24px;">${escapeHtml(opts.bodyText).replace(/\n/g, "<br>")}</p>`
    : "";
  const headline = escapeHtml(opts.headline || "בקשה לחתימה דיגיטלית");
  const action = opts.signingUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto 24px;">
              <tr>
                <td align="center" bgcolor="${colors.buttonColor}" style="background-color:${colors.buttonColor};border-radius:8px;">
                  <a href="${signingUrl}" style="display:inline-block;padding:14px 32px;color:${colors.buttonText};text-decoration:none;font-size:16px;font-weight:bold;font-family:Arial,Helvetica,sans-serif;">לחץ כאן לחתימה</a>
                </td>
              </tr>
            </table>
            <p style="font-size:13px;color:#888888;word-break:break-all;margin:0;">או העתק את הקישור: ${signingUrl}</p>`
    : "";
  return `<!DOCTYPE html>
<html dir="rtl" lang="he">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family: Arial, Helvetica, sans-serif; background-color: ${colors.pageBackground}; margin: 0; padding: 0;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${colors.pageBackground};padding:20px 0;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background-color:${colors.cardBackground};">
        <tr>
          <td align="center" bgcolor="${colors.headerColor}" style="background-color:${colors.headerColor};padding:28px 24px;">
            ${logo}
            <h1 style="color:${colors.headerText};margin:0;font-size:22px;font-family:Arial,Helvetica,sans-serif;font-weight:bold;">${headline}</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:28px 24px;font-family:Arial,Helvetica,sans-serif;" align="right">
            <p style="font-size:17px;color:${colors.textColor};margin:0 0 12px;">שלום ${recipientName},</p>
            ${
              customBody ||
              `<p style="font-size:15px;color:${colors.textColor};line-height:1.6;margin:0 0 24px;">
              ${senderName ? `${senderName} שלח/ה לך` : "נשלח לך"} מסמך לחתימה דיגיטלית:
              <strong>${documentTitle}</strong>
            </p>`
            }
            ${action}
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/** Escapes text for HTML content and attribute values. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
