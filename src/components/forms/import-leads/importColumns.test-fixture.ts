// The spreadsheet columns the import cases draw from, each with its value generator.

/** Picks one item with the generator. */
export function pick<T>(r: () => number, items: Array<T>): T {
  return items[Math.floor(r() * items.length)];
}

/** Column name and a generator of its cell values. */
export const COLUMNS: Array<[string, (r: () => number, i: number) => unknown]> =
  [
    [
      "שם העסק",
      (r, i) => pick(r, ["", `Biz ${i % 4}`, "Dentiq", ` Acme ${i} `]),
    ],
    ["שם איש קשר", (r, i) => pick(r, ["", `Dana ${i}`, "Ron"])],
    [
      "טלפון",
      (r, i) =>
        pick(r, [
          "",
          `050-12345${i % 3}${i % 2}`,
          "972501234500",
          "0601234500",
          "+972 52 999 0000",
          "abc",
        ]),
    ],
    ["אימייל", (r, i) => pick(r, ["", `a${i % 3}@x.com`, "no-at", "B@Y.com"])],
    [
      "מקור",
      (r) =>
        pick(r, ["", "facebook", "גוגל", "אתר", "Instagram ads", "referral"]),
    ],
    [
      "סטטוס",
      (r) =>
        pick(r, [
          "",
          "חדש",
          "Hot",
          "won",
          "לא רלוונטי",
          "תואמה פגישה",
          "custom-x",
          "Hot",
        ]),
    ],
    ["תגיות", (r) => pick(r, ["", "vip", "vip, b2b", " a ,, b", "Known"])],
    ["עדכון 1", (r) => pick(r, ["", "called", "sent offer"])],
    ["עדכון 2", (r) => pick(r, ["", "follow up"])],
    ["תקציב", (r) => pick(r, ["", "1,500 ₪", "-3", "abc", 2500])],
    [
      "תאריך פגישה",
      (r) =>
        pick(r, [
          "",
          "5/3/26",
          "31/02/2026",
          "2026-04-07",
          "07.08.2025",
          "13/13/2020",
          45000,
        ]),
    ],
    [
      "תאריך יצירה",
      (r) => pick(r, ["", "1/1/99", "2025-12-01T10:00", "12-11-2026"]),
    ],
    ["שם קמפיין", (r) => pick(r, ["", "Winter sale", "lead form A"])],
    ["הערות", (r) => pick(r, ["", "note"])],
    ["Random col", (r) => pick(r, ["", "x", "y"])],
    ["סגירה", (r) => pick(r, ["", "1/2/2026"])],
  ];
