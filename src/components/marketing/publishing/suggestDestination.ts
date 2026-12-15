import type { ImportRow } from "./types";

/** The magazine and category whose subject fits the client, keyword and topic of an imported row. */
export function suggestDestination(
  row: Pick<ImportRow, "customerName" | "primaryKeyword" | "topic">,
) {
  const text =
    `${row.customerName} ${row.primaryKeyword} ${row.topic}`.toLowerCase();
  /** Whether the row mentions any of the terms. */
  function includes(...terms: Array<string>) {
    return terms.some((term) => text.includes(term));
  }
  if (includes("שיניים", "חניכיים", "רופא", "רפוא", "טיפולית", "שיקום")) {
    return {
      siteKey: "site-05",
      category: includes("שיניים", "חניכיים") ? "רפואת שיניים" : "טיפול ושיקום",
    };
  }
  if (includes("טיול", "טרק", "צלילה", "אילת", "יפן", "סין")) {
    return {
      siteKey: "site-08",
      category: includes("צלילה") ? "צלילה וים" : "טיולים בעולם",
    };
  }
  if (
    includes(
      "אדריכ",
      "קרמיקה",
      "מטבח",
      "עץ",
      "ממד",
      "מיגונית",
      "מיגון חדר",
      "מעלית",
    )
  ) {
    return {
      siteKey: "site-04",
      category: includes("מיגון", "ממד", "מיגונית")
        ? "מיגון ובטיחות"
        : "בנייה ושיפוצים",
    };
  }
  if (
    includes("מכונת", "תעשיית", "אריז", "חד פעמי", "תאורה", "ניקוי", "כביסה")
  ) {
    return {
      siteKey: "site-09",
      category: includes("אריז") ? "אריזה ומיתוג" : "תעשייה וציוד",
    };
  }
  if (
    includes("רואה חשבון", "פנסי", "זכיינ", "השמה", "שיווק", "עסק", "כספים")
  ) {
    return {
      siteKey: "site-03",
      category: includes("שיווק")
        ? "שיווק ודיגיטל"
        : includes("השמה")
          ? "קריירה והשמה"
          : "עסקים",
    };
  }
  if (includes("כלב", "פאות", "כיסוי ראש", "מטפחת", "מתנות", "העצמה", "סטרס")) {
    return {
      siteKey: "site-06",
      category: includes("כלב")
        ? "בעלי חיים"
        : includes("פאה", "כיסוי", "מטפחת")
          ? "אופנה וטיפוח"
          : "התפתחות אישית",
    };
  }
  if (includes("עורך דין", 'עו"ד', "גישור", "חקיר", "ביטוח לאומי")) {
    return { siteKey: "site-02", category: "משפט וזכויות" };
  }
  if (includes("טכנולוג", "שליטה ובקרה", "בטיחות", "רכב שטח")) {
    return { siteKey: "site-01", category: "טכנולוגיה" };
  }
  if (includes("זהב", "קנייה", "קונה", "צרכנ")) {
    return { siteKey: "site-07", category: "כסף וחיסכון" };
  }
  return { siteKey: "site-10", category: "איך עושים" };
}
