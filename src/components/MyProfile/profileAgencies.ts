import { supabase } from "@/integrations/supabase/client";

export type ProfileAgency = { id: string; name: string };

const AGENCY_SELECT = `
          agencies (
            id,
            name
          )
        `;

/** Agencies a campaigner is linked to. */
export async function fetchCampaignerAgencies(campaignerId: string) {
  const { data, error } = await supabase
    .from("campaigner_agencies")
    .select(AGENCY_SELECT)
    .eq("campaigner_id", campaignerId);
  if (error) {
    throw error;
  }
  return data.map((row) => row.agencies).filter(isAgency);
}

/** Agencies a team manager manages. */
export async function fetchManagedAgencies(userId: string) {
  const { data, error } = await supabase
    .from("user_managed_agencies")
    .select(AGENCY_SELECT)
    .eq("user_id", userId);
  if (error) {
    throw error;
  }
  return data.map((row) => row.agencies).filter(isAgency);
}

/** Agencies linked to a sales person (there can be several). */
export async function fetchSalesPersonAgencies(salesPersonId: string) {
  const { data, error } = await supabase
    .from("sales_person_agencies")
    .select(AGENCY_SELECT)
    .eq("sales_person_id", salesPersonId);
  if (error) {
    throw error;
  }
  return data.map((row) => row.agencies).filter(isAgency);
}

/** A link whose agency row could not be read has none. */
function isAgency(agency: ProfileAgency | null): agency is ProfileAgency {
  return !!agency;
}
