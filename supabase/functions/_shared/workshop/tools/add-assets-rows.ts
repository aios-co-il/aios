import { hostLabel } from "../assets.ts";
import { type Db } from "../db.ts";
import { asRecord } from "../record.ts";

/** What adding one entry did: the asset it added, or why it failed. */
export interface AssetOutcome {
  added?: { title: string; type: string };
  failed?: { url?: string; reason: string };
}

interface Scope {
  tenantId: string;
  itemId: string;
}

/** Saves a text entry (a brief, guidelines) to the project's assets. */
export async function addTextAsset(
  supabase: Db,
  scope: Scope,
  item: Record<string, unknown>,
  title: string,
): Promise<AssetOutcome> {
  const text = String(item.text ?? "")
    .trim()
    .slice(0, 8000);
  if (!text) {
    return { failed: { reason: "טקסט ריק" } };
  }
  const savedText = await supabase.from("workshop_assets").insert({
    tenant_id: scope.tenantId,
    item_id: scope.itemId,
    asset_type: "text",
    source: "carmen",
    title: title || "בריף",
    text,
  });
  if (savedText.error) {
    return {
      failed: { url: title || "בריף", reason: savedText.error.message },
    };
  }
  return { added: { title: title || "בריף", type: "text" } };
}

/** Saves a link the project does not hold yet. */
export async function addLinkAsset(
  supabase: Db,
  scope: Scope,
  url: string,
  title: string,
): Promise<AssetOutcome> {
  const savedLink = await supabase.from("workshop_assets").insert({
    tenant_id: scope.tenantId,
    item_id: scope.itemId,
    asset_type: "link",
    source: "carmen",
    title: title || hostLabel(url),
    url,
  });
  if (savedLink.error) {
    return { failed: { url, reason: savedLink.error.message } };
  }
  return { added: { title: title || hostLabel(url), type: "link" } };
}

/** The tool's answer: what was added, what failed and what Carmen tells the user. */
export function addAssetsReply(
  requested: Array<unknown>,
  added: Array<{ title: string; type: string }>,
  failed: Array<{ url?: string; reason: string }>,
  logoUrl: string | null,
  itemId: string,
) {
  // Every entry failing is an error the model and the turn's fallback reply must see: without
  // it Carmen retried the same import until the turn ran out of steps (Staging, 3 Nov). The
  // error is a short line for the user; the raw reasons stay in `failed` for Carmen.
  const success = failed.length < requested.length;
  return {
    success,
    ...(success ? {} : { error: allFailedSummary(requested) }),
    added,
    failed,
    ...(logoUrl ? { logo_url: logoUrl } : {}),
    message: `${
      added.length > 0
        ? `נוספו ${added.length} נכסים ללשונית הנכסים.${failed.length > 0 ? ` ${failed.length} לא נקלטו.` : ""}`
        : logoUrl
          ? ""
          : "לא נוסף שום נכס. אמרי למשתמש למה בפשטות."
    }${logoUrl ? " הלוגו נשמר לפרויקט ויופיע בסגיר הסרט." : ""}`.trim(),
    workshop: { event: "artifacts", item_id: itemId },
  };
}

/** What the user hears when nothing was added: pictures that could not be fetched, or else. */
function allFailedSummary(requested: Array<unknown>): string {
  const images = requested.some((entry) => asRecord(entry).kind === "image");
  return images ? "הורדת התמונות לפרויקט נכשלה" : "הנכסים לא נוספו לפרויקט";
}
