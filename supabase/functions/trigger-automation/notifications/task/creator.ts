/** Who created the task: their profile, name, phone and home tenant. */
export type TaskCreator = {
  profile: any;
  name: string;
  phone: string;
  homeTenantId: string | null;
};

/**
 * The task creator's profile, with the name, phone and home tenant their
 * campaigner or sales-person row fills in where the profile has none.
 */
export async function readTaskCreator(
  supabase: any,
  createdBy: string | null,
): Promise<TaskCreator> {
  const creator: TaskCreator = {
    profile: null,
    name: "",
    phone: "",
    homeTenantId: null,
  };
  if (!createdBy) {
    return creator;
  }
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, phone, campaigner_id, sales_person_id")
    .eq("id", createdBy)
    .maybeSingle();
  if (profileError) {
    throw profileError;
  }
  creator.profile = profile;
  creator.name = String(profile?.full_name || "").trim();
  creator.phone = String(profile?.phone || "").trim();
  if (profile?.campaigner_id) {
    const { data: creatorCampaigner, error: creatorCampaignerError } =
      await supabase
        .from("campaigners")
        .select("full_name, phone, tenant_id")
        .eq("id", profile.campaigner_id)
        .maybeSingle();
    if (creatorCampaignerError) {
      throw creatorCampaignerError;
    }
    creator.name =
      creator.name || String(creatorCampaigner?.full_name || "").trim();
    creator.phone =
      creator.phone || String(creatorCampaigner?.phone || "").trim();
    creator.homeTenantId = creatorCampaigner?.tenant_id || null;
  }
  if (
    profile?.sales_person_id &&
    (!creator.name || !creator.phone || !creator.homeTenantId)
  ) {
    const { data: creatorSalesPerson, error: creatorSalesPersonError } =
      await supabase
        .from("sales_people")
        .select("full_name, phone, tenant_id")
        .eq("id", profile.sales_person_id)
        .maybeSingle();
    if (creatorSalesPersonError) {
      throw creatorSalesPersonError;
    }
    creator.name =
      creator.name || String(creatorSalesPerson?.full_name || "").trim();
    creator.phone =
      creator.phone || String(creatorSalesPerson?.phone || "").trim();
    creator.homeTenantId =
      creator.homeTenantId || creatorSalesPerson?.tenant_id || null;
  }
  return creator;
}

/**
 * A new collaborator hears about the task from whoever added them, and an
 * adder who added themselves hears nothing. Returns the refusal, or null
 * after naming the adder as the creator.
 */
export async function checkCollaboratorAdded(
  supabase: any,
  requestBody: any,
  task: any,
  overrideCampaignerId: string,
  creator: TaskCreator,
) {
  if (!overrideCampaignerId) {
    return {
      handled: true,
      sent: false,
      reason: "notify_campaigner_id missing",
      task_id: task.id,
    };
  }
  const adderUserId = String(requestBody?.data?.user_id || "").trim();
  if (!adderUserId) {
    return null;
  }
  const { data: adderProfile, error: adderError } = await supabase
    .from("profiles")
    .select("full_name, campaigner_id")
    .eq("id", adderUserId)
    .maybeSingle();
  if (adderError) {
    throw adderError;
  }
  if (adderProfile?.full_name) {
    creator.name = String(adderProfile.full_name).trim();
  }
  if (
    adderProfile?.campaigner_id &&
    adderProfile.campaigner_id === (overrideCampaignerId || task.campaigner_id)
  ) {
    return {
      handled: true,
      sent: false,
      reason: "self collaborator skip",
      task_id: task.id,
    };
  }
  return null;
}
