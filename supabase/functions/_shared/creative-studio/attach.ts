import { ATTACH_ROLES } from "./options.ts";
import { savePayload } from "./scenes-db.ts";
import { asRecord, isHttpUrl, pick, text, type StudioCall } from "./values.ts";

/** attach_to_project: saves a linked file as the logo, a style reference, the brand book or the character. */
export async function attachToProject({
  supabase,
  tenantId,
  project,
  payload,
  video,
  args,
}: StudioCall) {
  const role = pick(ATTACH_ROLES, args.role);
  const url = args.file_url;
  if (!role) {
    return { error: "role לא תקין" };
  }
  if (!isHttpUrl(url)) {
    return { error: "file_url חייב להיות קישור https" };
  }
  const fileName = text(args.file_name, 200);
  const next = { ...payload };
  if (role === "logo") {
    next.logo_url = url;
  }
  if (role === "style_reference") {
    const refs = Array.isArray(payload.style_references)
      ? [...(payload.style_references as Array<unknown>)]
      : [];
    if (!refs.some((ref) => asRecord(ref).url === url)) {
      refs.push({ url, ...(fileName ? { name: fileName } : {}) });
    }
    next.style_references = refs.slice(-12);
  }
  if (role === "brand_book") {
    next.brand_book = {
      ...asRecord(payload.brand_book),
      colors: Array.isArray(asRecord(payload.brand_book).colors)
        ? asRecord(payload.brand_book).colors
        : [],
      notes: text(asRecord(payload.brand_book).notes) ?? "",
      source: "upload",
      fileUrl: url,
      ...(fileName ? { fileName } : {}),
    };
  }
  if (role === "character") {
    next.video = { ...video, character_ref_url: url };
  }
  await savePayload(supabase, tenantId, project, next);
  return { attached: true, role };
}
