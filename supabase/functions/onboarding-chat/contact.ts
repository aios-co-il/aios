// An open onboarding link belongs to no card yet (David, 23.12). The chat first asks the
// visitor's name, business and phone, then binds the link to the org's card with that phone: the
// client's, else the lead's, else a new lead (David, 31.12). A lead goes through
// webhook-lead-intake, which only fills what its card lacks. From then on the link is like any
// card's link. The visitor never learns which card it was.
import { normalizePhone } from "../_shared/telephony/phone.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { parseQuestionSet, type QuestionSet } from "./config.ts";
import { findPhoneOwner } from "./phone-owner.ts";
import type { OnboardingLink } from "./store.ts";

export const CONTACT_KEYS = {
  name: "contact_name",
  business: "contact_business",
  phone: "contact_phone",
} as const;

const SECTION = "פרטים";
const ISRAELI_PHONE = /^0(5\d{8}|7\d{8}|[23489]\d{7})$/;

/** The three contact questions, asked first on an open link. */
const CONTACT_QUESTIONS = [
  {
    key: CONTACT_KEYS.name,
    section: SECTION,
    text: "איך קוראים לך?",
    hint: "השם המלא, כדי שהצוות ידע עם מי מדברים.",
  },
  {
    key: CONTACT_KEYS.business,
    section: SECTION,
    text: "מה שם העסק?",
    hint: "שם העסק כמו שהלקוחות שלו מכירים אותו.",
  },
  {
    key: CONTACT_KEYS.phone,
    section: SECTION,
    text: "מה מספר הטלפון שלך?",
    hint: "טלפון ישראלי, כדי שהצוות יחזור אליו. רשמי ב-answers רק את המספר עצמו. אם העדיף לא לתת, המשיכי בשאלות ובקשי שוב רק פעם אחת, ממש לפני הסיום.",
  },
];

/**
 * Once an open link has a name and an Israeli phone, binds it to the client or lead of the link's
 * org with that phone, or to a new lead, with the name and business he gave as known details.
 * Returns the link as it is now: bound, or unchanged while details are missing or no card was
 * found or made; the next turn tries again.
 */
export async function bindOpenLink(
  db: DbClient,
  link: OnboardingLink,
  answers: Record<string, string>,
): Promise<OnboardingLink> {
  const name = answers[CONTACT_KEYS.name]?.trim() ?? "";
  const phone = israeliPhone(answers[CONTACT_KEYS.phone]);
  if (!isOpenLink(link) || name.length < 2 || !phone) {
    return link;
  }
  const business = answers[CONTACT_KEYS.business]?.trim() ?? "";
  const card = await cardOf(db, link.tenantId, { name, business, phone });
  if (!card) {
    return link;
  }
  const known = { ...link.known, name, ...(business ? { business } : {}) };
  // tenant-scope: the link row's org; only a link that is still open is bound.
  const { data, error } = await db
    .from("onboarding_links")
    .update({ client_id: card.clientId, lead_id: card.leadId, known })
    .eq("tenant_id", link.tenantId)
    .eq("id", link.id)
    .is("lead_id", null)
    .is("client_id", null)
    .select("id");
  if (error) {
    throw new Error(`link bind failed: ${error.message}`);
  }
  if (!data?.length) {
    return link;
  }
  console.log(
    `onboarding-chat open link ${link.id} bound to ${card.clientId ? "client" : "lead"} ${card.clientId ?? card.leadId}`,
  );
  return { ...link, ...card, known };
}

/** The visitor's contact details, as he typed them. */
interface Contact {
  name: string;
  business: string;
  phone: string;
}

/** The card for these details, exactly one of the two; null when it could not be found or made. */
async function cardOf(
  db: DbClient,
  tenantId: string,
  contact: Contact,
): Promise<{ clientId: string | null; leadId: string | null } | null> {
  try {
    const owner = await findPhoneOwner(db, tenantId, contact.phone);
    if (owner.kind === "client") {
      return { clientId: owner.id, leadId: null };
    }
    const known = owner.kind === "lead" ? owner : null;
    const leadId = await saveLead(db, tenantId, contact, known);
    return leadId ? { clientId: null, leadId } : null;
  } catch (error) {
    console.error(
      "onboarding-chat card lookup failed:",
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
}

/**
 * The link's questions. A link that started open asks the contact details first and keeps them
 * in the list after it is bound, so the count of questions stays the same all along.
 */
export function linkQuestions(link: OnboardingLink): QuestionSet | null {
  const set = parseQuestionSet(link.questionSet);
  const startedOpen = isOpenLink(link) || CONTACT_KEYS.phone in link.answers;
  return set && startedOpen ? withContactQuestions(set) : set;
}

/** Whether the link belongs to no card yet. */
export function isOpenLink(link: OnboardingLink): boolean {
  return !link.clientId && !link.leadId;
}

/** The set with the contact questions first, for an open link. */
export function withContactQuestions(set: QuestionSet): QuestionSet {
  return { ...set, questions: [...CONTACT_QUESTIONS, ...set.questions] };
}

/** The phone as a local Israeli number (0501234567), or null when it is not one. */
export function israeliPhone(raw: string | undefined): string | null {
  const phone = normalizePhone(raw ?? "");
  return phone && ISRAELI_PHONE.test(phone) ? phone : null;
}

/** The answers without a phone that is not an Israeli number, so the bot asks for it again. */
export function dropBadPhone(
  answers: Record<string, string>,
): Record<string, string> {
  const phone = answers[CONTACT_KEYS.phone];
  if (phone === undefined || israeliPhone(phone)) {
    return answers;
  }
  return Object.fromEntries(
    Object.entries(answers).filter(([key]) => key !== CONTACT_KEYS.phone),
  );
}

/**
 * Sends the visitor to webhook-lead-intake as a lead of the org and returns its id. The intake
 * knows a returning lead by phone and e-mail together, so a lead the org already has is sent with
 * the ones on its card.
 */
async function saveLead(
  db: DbClient,
  tenantId: string,
  lead: Contact,
  existing: { phone: string | null; email: string | null } | null,
): Promise<string | null> {
  const secret = Deno.env.get("WEBHOOK_LEAD_INTAKE_SECRET") ?? "";
  const { data, error } = await db.functions.invoke<{ lead_id?: unknown }>(
    "webhook-lead-intake",
    {
      headers: secret ? { "x-webhook-secret": secret } : {},
      body: {
        tenant_id: tenantId,
        contact_name: lead.name,
        phone: existing?.phone ?? lead.phone,
        ...(existing?.email ? { email: existing.email } : {}),
        company_name: lead.business,
        source: "onboarding_link",
        campaign_name: "קישור אונבורדינג",
        notes: "הגיע דרך קישור אונבורדינג כללי. התשובות ייכנסו לכרטיס בסיום.",
      },
    },
  );
  if (error) {
    console.error(`onboarding-chat lead intake failed: ${error.message}`);
    return null;
  }
  return typeof data?.lead_id === "string" ? data.lead_id : null;
}
