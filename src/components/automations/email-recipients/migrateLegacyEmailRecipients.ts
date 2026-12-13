import type { EmailRecipient } from "./emailRecipientTypes";

/** The recipients of a stored email step, from email_recipients or the older to_email / email_field keys. */
export function migrateLegacyEmailRecipients(
  cfg: Record<string, any>,
): Array<EmailRecipient> {
  if (Array.isArray(cfg?.email_recipients) && cfg.email_recipients.length > 0) {
    return cfg.email_recipients as Array<EmailRecipient>;
  }
  if (cfg?.to_email) {
    return [{ type: "email_manual", email: cfg.to_email }];
  }
  if (cfg?.email_field) {
    return [{ type: "email_field", field: cfg.email_field }];
  }
  return [{ type: "email_field", field: "email" }];
}
