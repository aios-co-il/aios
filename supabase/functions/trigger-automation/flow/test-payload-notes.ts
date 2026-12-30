/** Meta lines from the cron-sync-facebook-leads notes header, which are not form fields. */
const META_KEYS = new Set([
  "leadgen_id",
  "facebook lead id",
  "facebook form",
  "form id",
  "created",
]);

/**
 * A test run of a flow reads the Facebook form fields saved in the lead's
 * notes (`fb_key: value`, or any other `key: value` line) into
 * `payloadData` as `fb_*` keys, without overwriting keys already there.
 */
export function addFacebookFieldsFromNotes(
  payloadData: Record<string, unknown>,
): void {
  if (!(payloadData.test && payloadData.notes)) {
    return;
  }
  const lines = String(payloadData.notes).split("\n");
  for (const line of lines) {
    // New explicit format: fb_key: value
    const fbMatch = line.match(/^(fb_[^:]+):\s*(.+)$/);
    if (fbMatch) {
      if (!(fbMatch[1] in payloadData)) {
        payloadData[fbMatch[1]] = fbMatch[2].trim();
      }
      continue;
    }
    // Generic key: value — register as fb_key unless it's a known meta line
    const kvMatch = line.match(/^([^:]+):\s*(.+)$/);
    if (kvMatch) {
      const rawKey = kvMatch[1].trim();
      if (META_KEYS.has(rawKey.toLowerCase())) {
        continue;
      }
      const key = `fb_${rawKey}`;
      if (!(key in payloadData)) {
        payloadData[key] = kvMatch[2].trim();
      }
    }
  }
}
