/** Zoom for Carmen's calendar tools: the tenant's server-to-server token and a new meeting. Zoom requires tenant_integrations.zoom. */

export function zoomUnavailableMessage() {
  return "Zoom לא מוגדר בטננט (חסר tenant_integrations.zoom עם account_id/client_id/client_secret). נוצר Google Meet במקום.";
}

export async function fetchZoomAccessToken(
  supabase,
  tenantId,
  fetchImpl = fetch,
) {
  const { data, error } = await supabase
    .from("tenant_integrations")
    .select("settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "zoom")
    .eq("is_active", true)
    .maybeSingle();
  if (error) {
    return { error: `שגיאת Zoom: ${error.message}` };
  }
  const settings = data?.settings || {};
  if (!settings.account_id || !settings.client_id || !settings.client_secret) {
    return { error: zoomUnavailableMessage(), configured: false };
  }
  const tokenResponse = await fetchImpl("https://zoom.us/oauth/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${settings.client_id}:${settings.client_secret}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "account_credentials",
      account_id: settings.account_id,
    }),
  });
  if (!tokenResponse.ok) {
    const errText = await tokenResponse.text();
    return {
      error: `אימות Zoom נכשל: ${errText.slice(0, 200)}`,
      configured: true,
    };
  }
  const tokenData = await tokenResponse.json();
  if (!tokenData.access_token) {
    return { error: "Zoom לא החזיר access_token", configured: true };
  }
  return { accessToken: tokenData.access_token, configured: true };
}

export async function createZoomMeeting({
  accessToken,
  topic,
  startDateTime,
  durationMinutes,
  fetchImpl = fetch,
}) {
  const body = {
    topic: topic || "Meeting",
    type: 2,
    start_time: startDateTime,
    duration: durationMinutes || 60,
    timezone: "Asia/Jerusalem",
    settings: {
      join_before_host: true,
      waiting_room: false,
      meeting_authentication: false,
    },
  };
  const resp = await fetchImpl("https://api.zoom.us/v2/users/me/meetings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    return { error: `יצירת פגישת Zoom נכשלה: ${data?.message || resp.status}` };
  }
  if (!data.join_url) {
    return { error: "Zoom לא החזיר join_url" };
  }
  return {
    join_url: data.join_url,
    meeting_id: data.id,
    start_url: data.start_url || null,
  };
}
