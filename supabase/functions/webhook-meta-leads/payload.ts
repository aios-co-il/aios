// The lead payload formats the webhook accepts (Unified.to list or single
// lead, Meta's own leadgen change, Make.com/generic data, a single object, or
// one under "lead"), read into one shape.

/** One lead as the webhook reads it from any format. */
export interface ParsedLead {
  name?: string;
  company_name?: string;
  contact_name?: string;
  full_name?: string;
  email?: string;
  phone?: string;
  form_name?: string;
  campaign_name?: string;
  ad_name?: string;
  leadgen_id?: string;
  raw?: any;
}

/** Every lead in the body, in the first format it matches. */
export function extractLeads(body: any): Array<ParsedLead> {
  const leads: Array<ParsedLead> = [];

  // Format 1: Unified.to webhook format (array of leads)
  if (Array.isArray(body)) {
    for (const item of body) {
      leads.push(parseLeadItem(item));
    }
    return leads;
  }

  // Format 2: Unified.to single lead
  if (body.id && (body.emails || body.telephones || body.name)) {
    leads.push(parseUnifiedLead(body));
    return leads;
  }

  // Format 3: Meta direct webhook format
  if (body.entry) {
    for (const entry of body.entry) {
      for (const change of entry.changes || []) {
        if (change.field === "leadgen" && change.value) {
          leads.push({
            leadgen_id: change.value.leadgen_id,
            form_name: change.value.form_id,
            campaign_name: change.value.ad_id,
            raw: change.value,
          });
        }
      }
    }
    return leads;
  }

  // Format 4: Make.com / generic format
  if (body.data && Array.isArray(body.data)) {
    for (const item of body.data) {
      leads.push(parseLeadItem(item));
    }
    return leads;
  }

  // Format 5: Single lead object
  if (body.email || body.phone || body.name || body.contact_name) {
    leads.push(parseLeadItem(body));
    return leads;
  }

  // Format 6: Wrapped in 'lead' key
  if (body.lead) {
    leads.push(parseLeadItem(body.lead));
    return leads;
  }

  return leads;
}

/** A Unified.to lead (emails and telephones lists). */
function parseUnifiedLead(item: any): ParsedLead {
  return {
    name: item.name || item.company_name || "",
    contact_name: item.name || "",
    email: Array.isArray(item.emails) ? item.emails[0]?.email : item.email,
    phone: Array.isArray(item.telephones)
      ? item.telephones[0]?.telephone
      : item.phone,
    company_name: item.company_name || item.company || "",
    raw: item,
  };
}

/** A lead object under any of its usual field spellings. */
function parseLeadItem(item: any): ParsedLead {
  return {
    name: item.name || item.company_name || item.full_name || "",
    contact_name: item.contact_name || item.full_name || item.name || "",
    full_name: item.full_name || item.name || "",
    email: item.email || item.Email || item.EMAIL || "",
    phone: item.phone || item.Phone || item.PHONE || item.phone_number || "",
    company_name: item.company_name || item.company || item.business_name || "",
    form_name: item.form_name || item.form_id || "",
    campaign_name: item.campaign_name || item.campaign_id || "",
    ad_name: item.ad_name || item.ad_id || "",
    leadgen_id: item.leadgen_id || item.id || "",
    raw: item,
  };
}
