import { normalizePhone } from "../_shared/telephony/phone.ts";
import type { ChatMessage, LeadDetails } from "./llm.ts";

const ISRAELI_PHONE = /^0(5\d{8}|7\d{8}|[23489]\d{7})$/;
const MAX_TRANSCRIPT_CHARS = 8000;

/** The phone as a local Israeli number (0501234567), or null when it is not one. */
export function israeliPhone(raw: string): string | null {
  const phone = normalizePhone(raw);
  return phone && ISRAELI_PHONE.test(phone) ? phone : null;
}

/** A lead ready to send: Lilo's details with a checked phone and a name. */
export interface ReadyLead extends LeadDetails {
  phone: string;
}

/** Lilo's details when they make a lead (a name and an Israeli phone), else null. */
export function readyLead(details: LeadDetails | null): ReadyLead | null {
  const phone = details ? israeliPhone(details.phone) : null;
  if (!details || !phone || details.name.length < 2) {
    return null;
  }
  return { ...details, phone };
}

/** The conversation as plain text for the lead's notes, newest lines kept when it is long. */
export function transcriptText(messages: Array<ChatMessage>): string {
  const text = messages
    .map((m) => `${m.role === "visitor" ? "מבקר" : "לילו"}: ${m.content}`)
    .join("\n");
  return text.length > MAX_TRANSCRIPT_CHARS
    ? `…${text.slice(-MAX_TRANSCRIPT_CHARS)}`
    : text;
}

/** What sending a lead needs: HTTP, and the CRM intake's address and secret. */
export interface LeadDeps {
  fetch: typeof fetch;
  supabaseUrl: string;
  crmIntakeSecret: string;
}

/**
 * Creates the lead in the site org's CRM through webhook-lead-intake, with the transcript as its
 * notes, and returns its id. Throws when the intake refuses it.
 */
export async function sendLead(
  tenantId: string,
  lead: ReadyLead,
  transcript: string,
  page: string,
  deps: LeadDeps,
): Promise<string | null> {
  const response = await deps.fetch(
    `${deps.supabaseUrl}/functions/v1/webhook-lead-intake`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(deps.crmIntakeSecret
          ? { "x-webhook-secret": deps.crmIntakeSecret }
          : {}),
      },
      body: JSON.stringify({
        tenant_id: tenantId,
        contact_name: lead.name,
        phone: lead.phone,
        company_name: lead.business,
        source: "aios_site_chat",
        campaign_name: "צ'אט לילו – אתר AIOS",
        notes: transcript,
        form_data: { עמוד: page, "מה צריך": lead.need },
      }),
    },
  );
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new Error(`CRM intake answered ${response.status}: ${detail}`);
  }
  const body = await response.json().catch(() => null);
  return typeof body?.lead_id === "string" ? body.lead_id : null;
}

/** The text cut to `max` characters, with an ellipsis when it was longer. */
function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text || "-";
}

/** The WhatsApp the org's owner gets for each new chat lead; visitor text is kept short. */
export function leadAlertText(lead: ReadyLead): string {
  return [
    "ליד חדש מהצ'אט של לילו באתר 🎯",
    `שם: ${clip(lead.name, 60)}`,
    `טלפון: ${lead.phone}`,
    `עסק: ${clip(lead.business, 80)}`,
    `מה צריך: ${clip(lead.need, 200)}`,
    "התמלול המלא בכרטיס הליד.",
  ].join("\n");
}
