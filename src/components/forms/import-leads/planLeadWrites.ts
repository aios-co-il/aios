import type { ImportRow } from "./types";

/** An imported row that updates an existing lead. */
export type LeadUpdate = ImportRow & { existingId: string };

/** A lead already in the tenant, as far as matching needs it. */
export type ExistingLead = {
  id: string;
  company_name: string | null;
  email: string | null;
  phone: string | null;
};

/** The last 9 digits of a phone (972 prefix read as 0), for matching. */
function normalizePhone(phone: string | null | undefined): string {
  if (!phone) {
    return "";
  }
  // Remove all non-digits
  let digits = phone.toString().replace(/\D/g, "");
  // Handle Israeli numbers - convert 972 prefix to 0
  if (digits.startsWith("972")) {
    digits = "0" + digits.slice(3);
  }
  // Take last 9 digits for comparison (ignores country code variations)
  return digits.slice(-9);
}

/** Trimmed, lowercased text for matching. */
function normalizeStr(s: string | null | undefined) {
  return (s || "").toString().trim().toLowerCase();
}

/**
 * Splits the rows into updates of existing leads (same phone, else same name
 * and email) and inserts; repeated phones in the file are skipped, and each
 * list keeps one row per lead.
 */
export function planLeadWrites(
  validLeads: Array<ImportRow>,
  existingLeads: Array<ExistingLead> | null,
) {
  // Build a set of normalized existing phones for fast duplicate detection
  const existingPhoneSet = new Set<string>();
  existingLeads?.forEach((l) => {
    const normalized = normalizePhone(l.phone);
    if (normalized) {
      existingPhoneSet.add(normalized);
    }
  });

  const leadUpdates: Array<LeadUpdate> = [];
  const leadInserts: Array<ImportRow> = [];

  // Track phones we're adding in this import to prevent in-file duplicates
  const importingPhones = new Set<string>();

  for (const { lead, tags, updates: rowUpdates, fromFile } of validLeads) {
    const name = normalizeStr(lead.company_name);
    const email = normalizeStr(lead.email);
    const rawPhone = (lead.phone || "").toString();
    const normalizedPhone = normalizePhone(rawPhone);

    // Check for duplicate by phone (primary duplicate detection)
    if (normalizedPhone) {
      // Skip if phone exists in database
      if (existingPhoneSet.has(normalizedPhone)) {
        // Find existing lead to update instead of insert
        const existingByPhone = existingLeads?.find(
          (e) => normalizePhone(e.phone) === normalizedPhone,
        );
        if (existingByPhone) {
          leadUpdates.push({
            lead: { ...lead, id: existingByPhone.id },
            tags,
            updates: rowUpdates,
            existingId: existingByPhone.id,
            fromFile,
          });
          continue;
        }
      }

      // Skip if phone already added in this import batch
      if (importingPhones.has(normalizedPhone)) {
        continue;
      }

      importingPhones.add(normalizedPhone);
    }

    // Fallback: check by company_name + email for leads without phone
    const existing = existingLeads?.find(
      (e) =>
        normalizeStr(e.company_name) === name &&
        email &&
        normalizeStr(e.email) === email,
    );

    if (existing) {
      leadUpdates.push({
        lead: { ...lead, id: existing.id },
        tags,
        updates: rowUpdates,
        existingId: existing.id,
        fromFile,
      });
    } else {
      leadInserts.push({ lead, tags, updates: rowUpdates });
    }
  }

  // Remove duplicates from leadUpdates - keep only the last entry for each existingId
  const uniqueUpdatesMap = new Map<string, (typeof leadUpdates)[0]>();
  for (const update of leadUpdates) {
    uniqueUpdatesMap.set(update.existingId, update);
  }
  const uniqueLeadUpdates = Array.from(uniqueUpdatesMap.values());

  // Remove duplicates from leadInserts based on normalized company_name + email/phone
  const uniqueInsertsMap = new Map<string, (typeof leadInserts)[0]>();
  for (const insert of leadInserts) {
    const name = normalizeStr(insert.lead.company_name);
    const email = normalizeStr(insert.lead.email);
    const phone = (insert.lead.phone || "").toString().replace(/[\s-]/g, "");
    const key = `${name}|${email || phone}`;
    uniqueInsertsMap.set(key, insert);
  }
  const uniqueLeadInserts = Array.from(uniqueInsertsMap.values());

  return { uniqueLeadUpdates, uniqueLeadInserts };
}
