// upload_media: uploads a header sample (image, video or PDF) through Meta's
// resumable upload and returns the handle a template header names.
import {
  META_TEMPLATE_HEADER_FORMAT_BY_MIME,
  uploadMetaTemplateMediaHandle,
} from "../../_shared/meta-whatsapp.ts";
import { reply } from "../respond.ts";
import type { TemplatesCall } from "../request/templates-call.ts";

/** Uploads the posted base64 file. */
export async function uploadMedia(call: TemplatesCall): Promise<Response> {
  const { body, transport } = call;
  // Kapso's proxy has no resumable-upload endpoint; such lines pick a
  // template header without sample media.
  if (transport.provider === "kapso") {
    return reply({ error: "template_media_upload_unsupported" }, 400);
  }
  const appId =
    Deno.env.get("FACEBOOK_APP_ID") ?? Deno.env.get("META_APP_ID") ?? "";
  if (!appId) {
    return reply({ error: "meta_app_id_not_configured" }, 503);
  }

  const mimeTypeRaw = String(body.mime_type ?? "")
    .trim()
    .toLowerCase();
  const fileName =
    String(body.file_name ?? "template-media").trim() || "template-media";
  const base64 = String(body.file_base64 ?? "");
  const mimeType = mimeTypeRaw === "image/jpg" ? "image/jpeg" : mimeTypeRaw;
  if (!mimeType || !META_TEMPLATE_HEADER_FORMAT_BY_MIME[mimeType]) {
    return reply({ error: "unsupported_template_media_type" }, 400);
  }
  if (!base64) {
    return reply({ error: "file_base64_required" }, 400);
  }

  let fileBytes: Uint8Array;
  try {
    fileBytes = decodeBase64Payload(base64);
  } catch {
    return reply({ error: "invalid_file_base64" }, 400);
  }

  try {
    const handle = await uploadMetaTemplateMediaHandle(
      appId,
      transport,
      fileName,
      mimeType,
      fileBytes,
    );
    return reply({
      success: true,
      handle,
      format: META_TEMPLATE_HEADER_FORMAT_BY_MIME[mimeType],
      file_name: fileName,
      mime_type: mimeType,
      byte_length: fileBytes.byteLength,
    });
  } catch (error) {
    return reply(
      { error: error instanceof Error ? error.message : "media_upload_failed" },
      400,
    );
  }
}

/** The bytes of a base64 string or data URL. */
function decodeBase64Payload(value: string): Uint8Array {
  const normalized = value.includes(",")
    ? (value.split(",").pop() ?? value)
    : value;
  const binary = atob(normalized.trim());
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}
