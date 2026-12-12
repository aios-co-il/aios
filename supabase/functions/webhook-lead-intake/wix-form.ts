import type { LeadPayload } from "./lead-payload.ts";

/**
 * Wix sends data nested in data.submissions[] with {label, value} objects:
 * maps Hebrew and English labels to lead fields; the rest goes to notes.
 */
export function parseWixForm(
  // deno-lint-ignore no-explicit-any
  rawBody: any,
  wixSubmissions: Array<{ label?: string; value?: string }>,
): { payload: LeadPayload; parsedFormData: Record<string, string> } {
  const parsedFormData: Record<string, string> = {};
  const parsed: Record<string, string> = {};

  for (const sub of wixSubmissions) {
    const label = (sub.label || "").trim().toLowerCase();
    const value = (sub.value || "").trim();
    if (!value) {
      continue;
    }
    parsedFormData[String(sub.label || label)] = value;

    // Map Hebrew and English Wix form labels to lead fields
    if (["שם מלא", "full name", "name", "שם"].includes(label)) {
      parsed.contact_name = value;
    } else if (["שם חברה", "company name", "company", "חברה"].includes(label)) {
      parsed.company_name = value;
    } else if (
      ["כתובת אימייל", "email", "אימייל", "מייל", 'דוא"ל'].includes(label)
    ) {
      parsed.email = value;
    } else if (
      ["טלפון", "phone", "מספר טלפון", "נייד", "telephone"].includes(label)
    ) {
      parsed.phone = value;
    } else if (
      ["הערות", "notes", "הודעה", "message", "תיאור"].includes(label)
    ) {
      parsed.notes = (parsed.notes ? parsed.notes + "\n" : "") + value;
    } else if (
      ["תקציב", "budget", "תקציב חודשי", "monthly budget"].includes(label)
    ) {
      parsed.monthly_budget = value;
    } else if (["תעשייה", "industry", "תחום"].includes(label)) {
      parsed.industry = value;
    } else if (["מוצרים", "products", "שירותים", "services"].includes(label)) {
      parsed.products = value;
    } else if (
      [
        "קמפיין",
        "שם קמפיין",
        "שם הקמפיין",
        "campaign",
        "campaign name",
        "campaign_name",
      ].includes(label)
    ) {
      parsed.campaign_name = value;
    } else {
      // Unknown fields go to notes
      parsed.notes =
        (parsed.notes ? parsed.notes + "\n" : "") + `${sub.label}: ${value}`;
    }
  }

  // Also check Wix contact object for fallbacks
  const wixContact = rawBody?.data?.contact;
  if (wixContact) {
    if (!parsed.contact_name && wixContact.name) {
      parsed.contact_name = [wixContact.name.first, wixContact.name.last]
        .filter(Boolean)
        .join(" ");
    }
    if (!parsed.email && wixContact.email) {
      parsed.email = wixContact.email;
    }
  }

  // Add form name as source context
  const formName = rawBody?.data?.formName;
  if (formName) {
    parsed.notes =
      (parsed.notes ? parsed.notes + "\n" : "") + `טופס: ${formName}`;
  }

  const payload: LeadPayload = {
    company_name: parsed.company_name || parsed.contact_name || "",
    contact_name: parsed.contact_name || undefined,
    email: parsed.email || undefined,
    phone: parsed.phone || undefined,
    notes: parsed.notes || undefined,
    monthly_budget: parsed.monthly_budget
      ? Number(parsed.monthly_budget) || undefined
      : undefined,
    industry: parsed.industry || undefined,
    products: parsed.products || undefined,
    campaign_name: parsed.campaign_name || undefined,
    source: "website",
    // Preserve any tenant/agency from body-level fields
    tenant_slug: rawBody.tenant_slug || undefined,
    tenant_id: rawBody.tenant_id || undefined,
    agency_id: rawBody.agency_id || undefined,
    client_id: rawBody.client_id || undefined,
    form_data: parsedFormData,
  };
  return { payload, parsedFormData };
}
