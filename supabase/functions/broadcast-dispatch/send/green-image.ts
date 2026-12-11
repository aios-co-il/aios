// An image straight to Green API (sendFileByUrl), used because
// send-green-api-file needs a user token, then the chat history row.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { TablesInsert } from "../../_shared/database.types.ts";
import type { SendOutcome } from "../types.ts";

type GreenLine = { instanceId: string; apiToken: string; countryCode: string };

/** The line's Green API instance, token and country code, or null. */
export async function greenLine(
  db: DbClient,
  integrationId: string | null,
): Promise<GreenLine | null> {
  // tenant-scope: the broadcast's own line, read by id ("null" finds none).
  const { data: integ } = await db
    .from("tenant_integrations")
    .select("api_key, settings")
    .eq("id", String(integrationId))
    .maybeSingle();
  const settings =
    integ?.settings &&
    typeof integ.settings === "object" &&
    !Array.isArray(integ.settings)
      ? integ.settings
      : {};
  if (!integ?.api_key || !settings.instance_id) {
    return null;
  }
  return {
    instanceId: String(settings.instance_id),
    apiToken: integ.api_key,
    countryCode: String(
      settings.country_code || settings.default_country_code || "972",
    ),
  };
}

/** Sends the image to `chatId`; on success stores `history` in chat_messages. */
export async function sendGreenImage(
  db: DbClient,
  line: GreenLine,
  chatId: string,
  imageUrl: string,
  caption: string,
  history: Omit<TablesInsert<"chat_messages">, "raw_provider_data">,
): Promise<SendOutcome> {
  const url = `https://api.green-api.com/waInstance${line.instanceId}/sendFileByUrl/${line.apiToken}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chatId,
      urlFile: imageUrl,
      fileName: "image.jpg",
      caption,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (res.ok) {
    const { error } = await db
      .from("chat_messages")
      .insert({ ...history, raw_provider_data: json });
    if (error) {
      console.error("[broadcast-dispatch] chat_messages insert failed", {
        broadcastId: history.send_ref,
        error,
      });
    }
  }
  return res.ok
    ? { ok: true, messageId: json?.idMessage }
    : { ok: false, error: JSON.stringify(json).slice(0, 300) };
}
