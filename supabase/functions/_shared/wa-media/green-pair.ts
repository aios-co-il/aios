/**
 * Pairs a gateway (Manus) WhatsApp message with the Green API row of the same message. A line
 * connected to both providers receives every message twice under one provider message id; Green
 * API carries the file, the gateway may not. Every read is keyed by the tenant.
 */
import type { DbClient } from "../supabase-clients.ts";
import type { ArchiveResult, KeptMedia } from "./archive.ts";

/** The provider message id a gateway row carries, or null. */
function providerMessageId(raw: unknown): string | null {
  if (typeof raw !== "object" || raw === null) {
    return null;
  }
  const value = (raw as Record<string, unknown>).messageId;

  return typeof value === "string" && value !== "" ? value : null;
}

/** The id of the tenant's Green API row for the same WhatsApp message, or null. */
export async function greenPairOf(
  sb: DbClient,
  tenantId: string,
  message: { provider: string | null; raw_provider_data: unknown },
): Promise<string | null> {
  const providerId = providerMessageId(message.raw_provider_data);
  if (message.provider !== "manus_wa" || !providerId) {
    return null;
  }
  const { data, error } = await sb
    .from("chat_messages")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("provider", "green_api")
    .eq("raw_provider_data->>idMessage", providerId)
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`green pair lookup failed: ${error.message}`);
  }

  return data?.id ?? null;
}

/** Records that the message's file is the one already kept; no second copy is stored, and a row
 * another path wrote meanwhile is left as it is. */
export async function linkMessageMedia(
  sb: DbClient,
  tenantId: string,
  messageId: string,
  media: KeptMedia,
): Promise<
  { ok: true; media: KeptMedia } | { ok: false; refusal: "store_failed" }
> {
  const { error } = await sb.from("wa_message_media").upsert(
    {
      tenant_id: tenantId,
      message_id: messageId,
      bucket_path: media.path,
      mime_type: media.mime,
      file_size: media.size,
    },
    { onConflict: "tenant_id,message_id", ignoreDuplicates: true },
  );
  if (error) {
    console.error(`[wa-media] link failed: ${error.message}`);
    return { ok: false, refusal: "store_failed" };
  }

  return { ok: true, media };
}

/** How often and how far apart a gateway message looks again for Green's copy (tests set 0). */
export const pairSettings = { retries: 3, retryMs: 2000 };

/**
 * A gateway message that names no file: the same WhatsApp message also reaches the line's Green
 * API instance (same provider message id), which carries the file. Keeps Green's file (through
 * `keepGreen`) and links it to this message, so a line connected to both needs no second
 * connection for its media.
 */
export async function pairedGreenMedia(
  sb: DbClient,
  tenantId: string,
  messageId: string,
  message: { provider: string | null; raw_provider_data: unknown },
  keepGreen: (greenMessageId: string) => Promise<ArchiveResult>,
): Promise<ArchiveResult> {
  let paired = await greenPairOf(sb, tenantId, message);
  // Both providers deliver at about the same time: give Green's copy a few seconds to land.
  for (let attempt = 0; !paired && attempt < pairSettings.retries; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, pairSettings.retryMs));
    paired = await greenPairOf(sb, tenantId, message);
  }
  if (!paired) {
    return { ok: false, refusal: "no_media" };
  }
  const green = await keepGreen(paired);
  if (!green.ok) {
    return green;
  }

  return await linkMessageMedia(sb, tenantId, messageId, green.media);
}
