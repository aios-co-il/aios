/** Which report tables are Meta reports, and the ad account id each one stores. */

export const META_REPORT_TABLE_TYPES = [
  "facebook_insights",
  "facebook_ecommerce",
];

/** `act_<id>` for a stored ad account id, bare or prefixed; null when blank. */
export function graphAccountId(value: unknown): string | null {
  const id =
    typeof value === "string"
      ? value.trim()
      : typeof value === "number" && Number.isInteger(value)
        ? String(value)
        : "";
  if (!id) {
    return null;
  }
  return id.startsWith("act_") ? id : `act_${id}`;
}
