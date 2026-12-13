/**
 * Seeded Google Sheet values for the import-broadcast-list-sheet
 * characterization test: headers the mapping guess knows and doesn't, and
 * cells of every shape the import normalises.
 */
import { pick } from "../_shared/testing/seeded.ts";

export const HEADERS = [
  "שם מלא",
  "Name",
  "איש קשר",
  "טלפון",
  "Mobile",
  "WhatsApp",
  "אימייל",
  "Email",
  "עיר",
  "Company Size",
  " הערות ",
  "",
  "Notes!",
];

const PHONES = [
  "050-1234567",
  "0501234567",
  "+972 50 123 4567",
  "00972501234567",
  "972521112222",
  "521112222",
  "1234",
  "abc",
  "",
];

const EMAILS = [" Dana@Example.com ", "dana@example.com", "x@y.co", "", "  "];

const WORDS = ["תל אביב", "Haifa", "  ", "", "10-50", "VIP", "0"];

/** One cell for this header, as a sheet might hold it. */
function cell(rnd: () => number, header: string): string | number | null {
  if (rnd() < 0.08) {
    return null;
  }
  if (/טלפון|mobile|whatsapp/i.test(header)) {
    return rnd() < 0.1 ? 501234567 : pick(rnd, PHONES);
  }
  if (/מייל|email/i.test(header)) {
    return pick(rnd, EMAILS);
  }
  if (/שם|name|קשר/i.test(header)) {
    return pick(rnd, ["דנה", " Ron ", "", "Avi Cohen"]);
  }
  return pick(rnd, WORDS);
}

/** A header row and up to eight data rows, some short or padded. */
export function sheetValues(rnd: () => number): Array<Array<unknown>> {
  const headers = HEADERS.filter(() => rnd() < 0.45);
  const rows = Array.from({ length: Math.floor(rnd() * 9) }, () => {
    const row: Array<unknown> = headers.map((h) => cell(rnd, h));
    return rnd() < 0.15 ? row.slice(0, Math.floor(rnd() * row.length)) : row;
  });
  return [headers, ...rows];
}

/** A column mapping for these headers: some mapped, some keys untrimmed. */
export function fieldMapFor(
  rnd: () => number,
  headers: Array<string>,
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const h of headers) {
    const roll = rnd();
    const field =
      roll < 0.2 ? "name" : roll < 0.4 ? "phone" : roll < 0.55 ? "email" : "";
    if (field) {
      map[rnd() < 0.2 ? h.trim() : h] = field;
    }
  }
  if (rnd() < 0.1) {
    map["Missing column"] = "phone";
  }
  return map;
}
