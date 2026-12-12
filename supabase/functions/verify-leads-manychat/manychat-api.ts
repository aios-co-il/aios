/** ManyChat subscriber reads for the lead check, and the shape of one checked lead. */

import { safeJson } from "./phone.ts";

export async function getPhoneFieldId(
  apiKey: string,
  supabase: any,
  tenantId: string,
): Promise<number | null> {
  const { data: integration } = await supabase
    .from("tenant_integrations")
    .select("settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "manychat")
    .single();

  const settings = (integration?.settings as Record<string, any>) || {};
  if (settings.phone_number_field_id) {
    return settings.phone_number_field_id;
  }

  const res = await fetch("https://api.manychat.com/fb/page/getCustomFields", {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
  });

  const data = await safeJson(res);
  if (data?.status === "success" && Array.isArray(data?.data)) {
    const phoneField = data.data.find(
      (f: any) => f.name?.toLowerCase() === "phone_number",
    );
    if (phoneField?.id) {
      await supabase
        .from("tenant_integrations")
        .update({
          settings: { ...settings, phone_number_field_id: phoneField.id },
        })
        .eq("tenant_id", tenantId)
        .eq("integration_type", "manychat");
      return phoneField.id;
    }
  }
  return null;
}

// Find subscriber by custom field
export async function findByCustomField(
  apiKey: string,
  fieldId: number,
  candidates: Array<string>,
): Promise<{
  id: string;
  status: string;
  whatsapp_phone: string | null;
} | null> {
  for (const candidate of candidates) {
    const url = `https://api.manychat.com/fb/subscriber/findByCustomField?field_id=${fieldId}&field_value=${encodeURIComponent(candidate)}`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    });

    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 2000));
      continue;
    }

    const data = await safeJson(res);
    if (data?.status === "success" && data?.data) {
      const subscribers = Array.isArray(data.data) ? data.data : [data.data];
      const active = subscribers.find(
        (s: any) => s?.status !== "deleted" && s?.id,
      );
      if (active) {
        return {
          id: String(active.id),
          status: active.status || "active",
          whatsapp_phone: active.whatsapp_phone || null,
        };
      }
      const first = subscribers.find((s: any) => s?.id);
      if (first) {
        return {
          id: String(first.id),
          status: first.status || "unknown",
          whatsapp_phone: first.whatsapp_phone || null,
        };
      }
    }
  }
  return null;
}

// Get subscriber info by ID
export async function getSubscriberInfo(
  apiKey: string,
  subscriberId: string,
): Promise<any | null> {
  const url = `https://api.manychat.com/fb/subscriber/getInfo?subscriber_id=${encodeURIComponent(subscriberId)}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
  });

  if (res.status === 429) {
    await new Promise((r) => setTimeout(r, 2000));
    return null;
  }

  const data = await safeJson(res);
  if (data?.status === "success" && data?.data) {
    return data.data;
  }
  return null;
}

export interface LeadResult {
  lead_id: string;
  lead_name: string;
  phone: string;
  saved_id: string | null;
  found_id: string | null;
  found_status: string | null;
  match: "ok" | "mismatch" | "not_found" | "no_phone" | "deleted";
  action: "none" | "fixed" | "error";
  details: string;
}
