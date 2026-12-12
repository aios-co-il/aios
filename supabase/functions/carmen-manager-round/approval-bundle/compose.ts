/**
 * The approval bundle text: each open request the recipient may approve, with
 * the code Carmen's chat answers to ("כן <קוד>" / "לא <קוד>"). Every line
 * starts with a Hebrew word.
 */
import { approvalDisplayCode } from "../../_shared/carmen/approvals/codes.ts";

/** The row fields the bundle shows. */
export type BundleRow = {
  id: string;
  title: string | null;
  description: string | null;
};

/** Requests shown in one message; the rest are counted. */
export const BUNDLE_MAX_ROWS = 15;

const PREVIEW_CHARS = 140;

/**
 * The message for `rows`; codes are computed against `listed`, the rows
 * Carmen's chat picks from, so a 4-digit clash shows the 6-digit code there too.
 */
export function composeApprovalBundle(
  rows: ReadonlyArray<BundleRow>,
  listed: ReadonlyArray<BundleRow>,
): string {
  const shown = rows.slice(0, BUNDLE_MAX_ROWS);
  const lines = [`חבילת אישורים: ${rows.length} בקשות מחכות לך.`];
  for (const row of shown) {
    lines.push("");
    lines.push(
      `קוד ${approvalDisplayCode(row, listed)}: ${row.title || "בקשה"}`,
    );
    const preview = previewOf(row.description);
    if (preview) {
      lines.push(`פרטים: ${preview}`);
    }
  }
  if (rows.length > shown.length) {
    lines.push("");
    lines.push(`ועוד ${rows.length - shown.length} בקשות במסך האישורים.`);
  }
  lines.push("");
  lines.push(
    'לאישור כתבו "כן" ואת הקוד, למשל "כן 1234". לדחייה כתבו "לא" ואת הקוד.',
  );
  return lines.join("\n");
}

function previewOf(description: string | null): string {
  const flat = (description ?? "").replace(/\s*\n+\s*/g, " / ").trim();
  return flat.length > PREVIEW_CHARS
    ? `${flat.slice(0, PREVIEW_CHARS - 1).trimEnd()}…`
    : flat;
}
