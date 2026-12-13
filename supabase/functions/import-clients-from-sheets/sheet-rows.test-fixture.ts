/**
 * The Google Sheets answers of the import-clients-from-sheets
 * characterization test: every header name the import reads, in English and
 * Hebrew, with values of every shape, and broken answers.
 */
import { pick } from "../_shared/testing/seeded.ts";

const HEADERS: Array<[Array<string>, Array<string>]> = [
  [
    ["name", "שם", "שם עסק", "Name "],
    ["Acme", " Beta ", "", "דנטל"],
  ],
  [
    ["agency_id", "מזהה סוכנות", "סוכנות"],
    ["agency-1", "agency-2", "agency-1", ""],
  ],
  [
    ["phone", "טלפון"],
    ["0501234567", ""],
  ],
  [
    ["email", "אימייל"],
    ["a@x.test", ""],
  ],
  [
    ["folder_link", "קישור לתיקיה"],
    ["https://drive/x", ""],
  ],
  [
    ["monthly_budget", "תקציב חודשי"],
    ["1500", "1,500", "abc", "0", ""],
  ],
  [
    ["website", "אתר"],
    ["https://acme.test", ""],
  ],
  [
    ["notes", "הערות"],
    ["note", ""],
  ],
  [
    ["tier", "רמת חשיבות"],
    ["a", "B", "c", "D", ""],
  ],
  [
    ["platform", "פלטפורמה", "פלפרמה"],
    [
      "SEO + PPC GOOGLE",
      "ppc goole+meta+PPC META",
      "social + full social + FULLSOCIAL + social meta",
      "automation+unknown",
      "FULLSOCIAL",
      "",
    ],
  ],
  [
    ["meta_ads_account_id", "חשבון מודעות meta", "חשבון מודעות META"],
    ["act_1", ""],
  ],
  [
    [
      "google_ads_account_id",
      "חשבון google",
      " חשבון google",
      "חשבון GOOGLE",
      " חשבון GOOGLE",
    ],
    ["123-456", ""],
  ],
  [["other column"], ["x"]],
];

/** A header row of some known columns and the data rows under it. */
function table(rnd: () => number): Array<Array<string>> {
  const columns = HEADERS.filter(
    ([, values]) => rnd() < 0.75 || ["Acme", "agency-1"].includes(values[0]),
  );
  const header = columns.map(([names]) => pick(rnd, names));
  const rows = [0, 1, 2, 3]
    .filter(() => rnd() < 0.7)
    .map(() => {
      if (rnd() < 0.08) {
        return [];
      }
      const row = columns.map(([, values]) => pick(rnd, values));
      return rnd() < 0.15 ? row.slice(0, Math.floor(row.length / 2)) : row;
    });
  return [header, ...rows];
}

/** What Google Sheets answers for the range. */
export function sheetAnswer(rnd: () => number): Response {
  const kind = pick(rnd, [
    "ok",
    "ok",
    "ok",
    "ok",
    "ok",
    "empty",
    "none",
    "fail",
  ]);
  if (kind === "fail") {
    return new Response("quota", {
      status: 429,
      statusText: "Too Many Requests",
    });
  }
  if (kind === "none") {
    return Response.json({});
  }
  return Response.json({ values: kind === "empty" ? [] : table(rnd) });
}
