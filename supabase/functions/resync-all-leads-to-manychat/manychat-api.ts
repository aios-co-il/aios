/** ManyChat subscriber lookups and field writes for the lead resync. */

export async function safeJson(res: Response): Promise<any> {
  const contentType = res.headers.get("content-type") || "";
  const text = await res.text();
  if (!contentType.includes("application/json")) {
    return { __nonJson: true, status: res.status, text: text.slice(0, 500) };
  }
  try {
    return JSON.parse(text);
  } catch (_e) {
    return { __parseError: true, status: res.status, text: text.slice(0, 500) };
  }
}

// Helper: Get phone_number custom field ID from ManyChat or cache
export async function getPhoneNumberFieldId(
  apiKey: string,
  supabase: any,
  tenantId: string,
): Promise<number | null> {
  // First check if we have it cached in settings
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

  // Fetch from ManyChat API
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
      // Cache it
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

// Sequential phone lookup to avoid rate limits
export async function findSubscriberByPhone(
  apiKey: string,
  candidates: Array<string>,
): Promise<string | null> {
  for (const candidate of candidates) {
    const url = `https://api.manychat.com/fb/subscriber/findBySystemField?phone=${encodeURIComponent(candidate)}`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    });

    // Handle rate limit
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 2000));
      continue;
    }

    const data = await safeJson(res);
    if (data?.status === "success" && data?.data?.id) {
      return String(data.data.id);
    }
  }
  return null;
}

export async function findSubscriberByEmail(
  apiKey: string,
  email?: string | null,
): Promise<string | null> {
  if (!email) {
    return null;
  }
  const url = `https://api.manychat.com/fb/subscriber/findBySystemField?email=${encodeURIComponent(email)}`;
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
  if (data?.status === "success" && data?.data?.id) {
    return String(data.data.id);
  }
  return null;
}

export async function findSubscriberByCustomField(
  apiKey: string,
  fieldId: number,
  candidates: Array<string>,
): Promise<string | null> {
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
    if (data?.status === "success" && data?.data?.id) {
      return String(data.data.id);
    }
  }
  return null;
}

export async function setCustomField(
  apiKey: string,
  subscriberId: string,
  fieldId: number,
  value: string,
): Promise<boolean> {
  const res = await fetch(
    "https://api.manychat.com/fb/subscriber/setCustomField",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        subscriber_id: subscriberId,
        field_id: fieldId,
        field_value: value,
      }),
    },
  );

  const data = await safeJson(res);
  return data?.status === "success";
}
