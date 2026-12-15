import { supabase } from "@/integrations/supabase/client";
import { buildImportRows } from "./buildImportRows";
import { createNewStatuses, createNewTags } from "./createNewValues";
import { planLeadWrites } from "./planLeadWrites";
import { writeLeadTags, writeLeadUpdates } from "./writeImportedLeads";
import { writeLeads } from "./writeLeads";
import type {
  ChatTagRow,
  FieldMapping,
  LeadStatusRow,
  NewValueItem,
  SheetRow,
} from "./types";

/** Everything one import run reads. */
export type ImportInput = {
  tenantId: string;
  fileName: string;
  rawData: Array<SheetRow>;
  mappings: Array<FieldMapping>;
  newValues: Array<NewValueItem>;
  existingStatuses: Array<LeadStatusRow>;
  existingTags: Array<ChatTagRow>;
  defaultAgencyId: string;
  defaultSalesPersonId: string;
};

/**
 * Imports the rows into the tenant: creates the new statuses and tags, saves
 * the file in import_history, updates matching leads, inserts the rest, and
 * adds their tags and update texts. Throws with a message for the user.
 */
export async function runLeadImport(input: ImportInput) {
  const { tenantId, rawData } = input;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error("משתמש לא מחובר");
  }

  const statusKeyMap = await createNewStatuses(
    tenantId,
    input.newValues,
    input.existingStatuses,
  );
  const tagIdMap = await createNewTags(
    tenantId,
    input.newValues,
    input.existingTags,
  );

  const validLeads = buildImportRows(rawData, input.mappings, {
    tenantId,
    defaultAgencyId: input.defaultAgencyId,
    defaultSalesPersonId: input.defaultSalesPersonId,
    statusKeyMap,
    existingStatuses: input.existingStatuses,
  });
  if (validLeads.length === 0) {
    throw new Error("לא נמצאו לידים תקינים בקובץ");
  }

  // Save backup
  await supabase.from("import_history").insert({
    tenant_id: tenantId,
    import_type: "leads",
    file_name: input.fileName,
    file_content: JSON.stringify(rawData),
    imported_by: user.id,
    records_count: validLeads.length,
  });

  // Get ALL existing leads for the tenant (not just agency) to prevent duplicates
  const { data: existingLeads } = await supabase
    .from("leads")
    .select("id, company_name, email, phone")
    .eq("tenant_id", tenantId);

  const { uniqueLeadUpdates, uniqueLeadInserts } = planLeadWrites(
    validLeads,
    existingLeads,
  );
  const insertedIds = await writeLeads(
    uniqueLeadUpdates,
    uniqueLeadInserts,
    tenantId,
  );
  const written = { uniqueLeadUpdates, uniqueLeadInserts, insertedIds };
  await writeLeadTags(written, tagIdMap, tenantId, user.id);
  const leadUpdates = await writeLeadUpdates(written, user.id);

  return {
    updates: uniqueLeadUpdates.length,
    inserts: uniqueLeadInserts.length,
    leadUpdates,
  };
}
