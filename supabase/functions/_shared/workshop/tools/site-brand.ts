import { type WorkshopDeps } from "../gate.ts";
import { asRecord } from "../record.ts";
import { type SiteReport } from "../site-report.ts";

/**
 * The project's payload after reading its site: the website when it had none and, when Carmen
 * asked to apply the brand, the site's colors, fonts and a stored copy of its logo.
 */
export async function brandFromSite(
  deps: WorkshopDeps,
  scope: { tenantId: string; itemId: string },
  payload: Record<string, unknown>,
  report: SiteReport,
  summary: string,
  applyBrand: boolean,
) {
  const { tenantId, itemId } = scope;
  let applied = false;
  let logoUrl: string | null = null;
  let logoError: string | null = null;
  const brand = asRecord(payload.brand_book);
  const nextPayload: Record<string, unknown> = { ...payload };
  if (
    typeof nextPayload.client_website !== "string" ||
    !nextPayload.client_website
  ) {
    nextPayload.client_website = report.url;
  }
  if (applyBrand) {
    nextPayload.brand_book = {
      ...brand,
      colors: report.colors.length > 0 ? report.colors : (brand.colors ?? []),
      fonts: report.fonts.length > 0 ? report.fonts : brand.fonts,
      notes: String(brand.notes ?? "") || summary.slice(0, 600),
      source: "auto",
    };
    // A copy in storage, as workshop_add_assets keeps a picture: the render worker reads only
    // storage and known media hosts, so the site's own link would leave the end card bare.
    if (report.logo && !nextPayload.logo_url) {
      const copied = deps.importImage
        ? await deps.importImage(report.logo, { tenantId, itemId })
        : { error: "ייבוא תמונות לא זמין כאן" };
      if (copied.url) {
        nextPayload.logo_url = logoUrl = copied.url;
      } else {
        logoError = copied.error ?? "הלוגו לא נקרא";
      }
    }
    applied = true;
  }
  return { nextPayload, applied, logoUrl, logoError };
}
