/* eslint-disable @typescript-eslint/no-explicit-any -- the lead payload is untyped */
import { leadOriginTagNames } from "@/lib/leadFields";
import { fieldMapOf, updateColumnsOf } from "./columnMap";
import { fieldsFromFile } from "./fillExistingLeads";
import { applyLeadField } from "./leadFieldValue";
import type { FieldMapping, ImportRow, LeadStatusRow, SheetRow } from "./types";

/** What every imported lead gets besides its cells. */
export type RowDefaults = {
  tenantId: string;
  defaultAgencyId: string;
  defaultSalesPersonId: string;
  statusKeyMap: Record<string, string>;
  existingStatuses: Array<LeadStatusRow>;
};

/**
 * The leads to import from the rows, each with its tags and update texts;
 * a row with no name, contact, email or phone is dropped.
 */
export function buildImportRows(
  rawData: Array<SheetRow>,
  mappings: Array<FieldMapping>,
  defaults: RowDefaults,
): Array<ImportRow> {
  const {
    tenantId,
    defaultAgencyId,
    defaultSalesPersonId,
    statusKeyMap,
    existingStatuses,
  } = defaults;
  const fieldMap = fieldMapOf(mappings);
  const updateColumns = updateColumnsOf(fieldMap);

  const mapped = rawData.map((row) => {
    const lead: any = {
      tenant_id: tenantId,
      agency_id:
        defaultAgencyId && defaultAgencyId !== "none" ? defaultAgencyId : null,
    };

    if (defaultSalesPersonId && defaultSalesPersonId !== "none") {
      lead.sales_person_id = defaultSalesPersonId;
    }

    // Store tags for later processing (not a lead field)
    let rowTags: Array<string> = [];

    // Collect updates from update columns
    const rowUpdates: Array<string> = [];
    updateColumns.forEach((col) => {
      const val = row[col];
      if (val && String(val).trim()) {
        rowUpdates.push(String(val).trim());
      }
    });

    // Map each field
    Object.entries(fieldMap).forEach(([csvCol, sysField]) => {
      const value = row[csvCol];
      if (
        value === undefined ||
        value === null ||
        String(value).trim() === ""
      ) {
        return;
      }

      const strValue = String(value).trim();

      rowTags = [
        ...rowTags,
        ...applyLeadField(
          lead,
          sysField,
          strValue,
          statusKeyMap,
          existingStatuses,
        ),
      ];
    });

    // What the file (and the chosen defaults) set, before the fallbacks:
    // all an existing lead may receive.
    const fromFile = fieldsFromFile(lead);

    // Fallbacks
    if (!lead.company_name && lead.contact_name) {
      lead.company_name = lead.contact_name;
    }
    if (!lead.source) {
      lead.source = "paid_ads";
    }
    if (!lead.status) {
      lead.status = "new";
    }
    if (!lead.created_at) {
      lead.created_at = new Date().toISOString();
    }

    const originTags = leadOriginTagNames({
      campaign_name: lead.campaign_name,
      source: lead.source,
    });
    const seenTags = new Set<string>();
    const mergedTags: Array<string> = [];
    for (const tag of [...rowTags, ...originTags]) {
      const key = tag.toLowerCase();
      if (seenTags.has(key)) {
        continue;
      }
      seenTags.add(key);
      mergedTags.push(tag);
    }

    return { lead, tags: mergedTags, updates: rowUpdates, fromFile };
  });

  // Filter valid leads - must have company_name (or can generate one)
  const validLeads = mapped.filter(({ lead }) => {
    const name = (lead.company_name || "").trim();
    const contact = (lead.contact_name || "").trim();
    const email = (lead.email || "").trim();
    const phone = (lead.phone || "").trim();

    // If no company_name, try to generate one from available fields
    if (!name) {
      if (contact) {
        lead.company_name = contact;
      } else if (email) {
        lead.company_name = email.split("@")[0];
      } else if (phone) {
        lead.company_name = `ליד ${phone}`;
      } else {
        return false; // No valid identifier at all
      }
    }

    return true;
  });

  return validLeads;
}
