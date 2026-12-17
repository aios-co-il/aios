import { getPath } from "../_shared/provider-json.ts";
// Maskyoo's Click2Call (onetouch) request, which rings the user's phone and
// connects it to the destination.

/** The tenant's active Maskyoo settings row (the columns this function reads). */
export interface MaskyooSettings {
  base_url: string;
  click2call_service: string | null;
  api_token: string;
  default_user_phone: string | null;
}

/** Maskyoo's answer: whether it accepted the call, and its parsed body. */
export interface MaskyooAnswer {
  ok: boolean;
  data: unknown;
}

/** Asks Maskyoo to connect userPhone to toNumber. */
export async function requestClick2Call(
  settings: MaskyooSettings,
  userPhone: string,
  toNumber: string,
): Promise<MaskyooAnswer> {
  const baseUrl = settings.base_url.replace(/\/$/, "");
  const params = new URLSearchParams({
    service: settings.click2call_service || "onetouch",
    user_phone: userPhone,
    destination: toNumber,
    format: "json",
  });
  const apiUrl = `${baseUrl}/api/?${params.toString()}`;

  const maskyooRes = await fetch(apiUrl, {
    method: "GET",
    headers: { Authorization: `Bearer ${settings.api_token}` },
  });
  const maskyooBody = await maskyooRes.text();
  let maskyooData: unknown = {};
  try {
    maskyooData = JSON.parse(maskyooBody);
  } catch {
    maskyooData = { raw: maskyooBody };
  }
  const refused =
    !maskyooRes.ok ||
    (getPath(maskyooData, "status", "code") &&
      getPath(maskyooData, "status", "code") !== "200");
  return { ok: !refused, data: maskyooData };
}
