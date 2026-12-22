// A recipient's merge fields and the message body it gets.
import {
  buildTemplateVars,
  renderTemplate,
  type TemplateVars,
} from "../../_shared/broadcast/template/template-vars.ts";
import { whatsappUnsubscribeFooter } from "../../_shared/broadcast/blacklist.ts";
import type { Broadcast, Recipient } from "../types.ts";

/**
 * Merge fields come from the recipient's vars snapshot; older rows (before
 * vars existed) fall back to name / phone / email columns.
 */
export function recipientVars(
  r: Pick<
    Recipient,
    "contact_name" | "email" | "phone" | "entity_type" | "vars"
  >,
): TemplateVars {
  const base = buildTemplateVars({
    contact_name: r.contact_name,
    email: r.email,
    phone: r.entity_type === "wa_group" ? null : r.phone,
  });
  // Legacy JSON values must be text before the HTML renderer escapes them.
  const vars =
    r.vars && typeof r.vars === "object" && !Array.isArray(r.vars)
      ? Object.fromEntries(
          Object.entries(r.vars).map(([key, value]) => [
            key,
            value == null ? "" : String(value),
          ]),
        )
      : {};
  return { ...base, ...vars };
}

/** The rendered text; a mailing to a contact ends with the unsubscribe link. */
export function messageBody(
  b: Broadcast,
  r: Recipient,
  vars: TemplateVars,
  unsubUrl: string,
): string {
  return (
    renderTemplate(b.body_text || "", vars) +
    (b.channel !== "email" && r.entity_type !== "wa_group"
      ? whatsappUnsubscribeFooter(unsubUrl)
      : "")
  );
}
