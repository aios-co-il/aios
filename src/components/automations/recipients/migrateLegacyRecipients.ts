import type { Recipient } from "./recipientTypes";

// Legacy → recipients[] migration helper
export function migrateLegacyRecipients(
  cfg: Record<string, any>,
): Array<Recipient> {
  if (Array.isArray(cfg?.recipients) && cfg.recipients.length > 0) {
    return cfg.recipients as Array<Recipient>;
  }
  const mode = cfg?.phone_mode;
  if (mode === "manual" && cfg?.manual_phone) {
    return [{ type: "phone_manual", phone: cfg.manual_phone }];
  }
  if (mode === "group_manual" && cfg?.manual_group_id) {
    return [{ type: "group_manual", group_id: cfg.manual_group_id }];
  }
  if (mode === "group_field") {
    return [
      { type: "group_field", field: cfg.group_id_field || "group_chat_id" },
    ];
  }
  if (mode === "field" && cfg?.phone_field) {
    return [{ type: "phone_field", field: cfg.phone_field }];
  }
  // Default to dynamic phone field
  return [{ type: "phone_field", field: cfg?.phone_field || "phone" }];
}
