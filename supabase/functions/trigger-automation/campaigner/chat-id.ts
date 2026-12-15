/**
 * The WhatsApp chat a campaigner step sends to: the campaigner's group when
 * the step targets it, else their phone. Missing trigger values are read
 * from the campaigner row; no chat at all throws.
 */
export async function resolveCampaignerChatId(
  supabase: any,
  data: any,
  sendTarget: unknown,
): Promise<string> {
  // Get campaigner data from the trigger data
  let campaignerPhone = data.campaigner_phone;
  let campaignerGroupId = data.campaigner_whatsapp_group_id;
  const campaignerId = data.campaigner_id;

  // If no data from trigger, try to fetch from database
  if (campaignerId && (!campaignerPhone || !campaignerGroupId)) {
    const { data: campaigner } = await supabase
      .from("campaigners")
      .select("phone, whatsapp_group_id, full_name")
      .eq("id", campaignerId)
      .single();

    if (campaigner) {
      campaignerPhone = campaigner.phone || campaignerPhone;
      campaignerGroupId = campaigner.whatsapp_group_id || campaignerGroupId;
    }
  }

  let chatId: string | null = null;
  if (sendTarget === "group" && campaignerGroupId) {
    chatId = campaignerGroupId.includes("@g.us")
      ? campaignerGroupId
      : `${campaignerGroupId}@g.us`;
  } else if (campaignerPhone) {
    const cleanPhone = campaignerPhone.replace(/\D/g, "");
    const last9 = cleanPhone.slice(-9);
    chatId = `972${last9}@c.us`;
  }

  if (!chatId) {
    if (sendTarget === "group") {
      throw new Error(
        "לא נמצא מזהה קבוצת WhatsApp לקמפיינר. יש להגדיר מזהה קבוצה בכרטיס הקמפיינר",
      );
    }
    throw new Error("לא נמצא מספר טלפון לקמפיינר");
  }
  return chatId;
}
