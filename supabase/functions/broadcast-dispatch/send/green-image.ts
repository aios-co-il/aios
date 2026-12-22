import { fetchGreenApi } from "../../_shared/green-api/fetch.ts";
import { z } from "npm:zod@3.25.76";
import { providerMessageId } from "./providerMessageId.ts";
// An image straight to Green API (sendFileByUrl), used because
// send-green-api-file needs a user token, then the chat history row.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { TablesInsert } from "../../_shared/database.types.ts";
import type { SendOutcome } from "../types.ts";

const settingValue = z
  .union([z.string(), z.number()])
  .optional()
  .catch(undefined);
const lineSettings = z
  .object({
    instance_id: settingValue,
    country_code: settingValue,
    default_country_code: settingValue,
  })
  .catch({});

type GreenLine = { instanceId: string; apiToken: string; countryCode: string };

/** The line's Green API instance, token and country code, or null. */
export async function greenLine(
  db: DbClient,
  integrationId: string | null,
): Promise<GreenLine | null> {
  if (!integrationId) {
    return null;
  }

  // tenant-scope: the broadcast's own selected line, read by id after the dispatch tenant checks.
  const { data: integ, error } = await db
    .from("tenant_integrations")
    .select("api_key, settings")
    .eq("id", integrationId)
    .maybeSingle();
  if (error) {
    console.error("[broadcast-dispatch] integration read failed", {
      integrationId,
      error: error.message,
    });
    return null;
  }
  const settings = lineSettings.parse(integ?.settings);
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
  const res = await fetchGreenApi(url, {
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
    ? { ok: true, messageId: providerMessageId(json, "idMessage") }
    : { ok: false, error: JSON.stringify(json).slice(0, 300) };
}
