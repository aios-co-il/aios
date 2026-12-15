import type { Tables } from "../database.types.ts";

/** Whether a group author may talk to Carmen, and how she should treat them. */
export type CarmenIdentityAccess =
  | {
      allowed: true;
      context: string;
      role: "staff" | "client_contact";
      /** The author's real phone (a LID resolved through wa_lid_map). */
      phone: string;
    }
  | { allowed: false; reply: string | null; reason: string };

/** Who wrote in the group, and the group's settings that admit them. */
export type GroupAuthor = {
  tenantId: string;
  chatId: string;
  phoneNumber: string;
  senderName: string | null | undefined;
  allowedPhones: unknown;
  policyPhoneEntries?: Array<unknown>;
};

export type IdentityRow = Pick<
  Tables<"carmen_whatsapp_identities">,
  | "id"
  | "phone"
  | "entity_type"
  | "entity_id"
  | "client_id"
  | "display_name"
  | "role_title"
  | "status"
  | "verified_at"
> &
  Partial<
    Pick<
      Tables<"carmen_whatsapp_identities">,
      "surfaces" | "scope_mode" | "allowed_group_ids" | "dev_escalation_tier"
    >
  >;

export type ApprovedIdentity = IdentityRow & { status: "approved" };

export const UNKNOWN_AUTHOR_REPLY =
  "אני לא מזהה אותך. בקש ממנהל המערכת להוסיף את מספר הטלפון שלך להגדרות קארמן, כדי שאוכל לזהות אותך ולתת לך שירות.";
