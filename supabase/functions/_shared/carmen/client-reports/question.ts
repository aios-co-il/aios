// Whether a client's message in its group asks about its campaign reports,
// for groups at the client_reports level. Deterministic on purpose: only a
// plain question about results gets the report links; anything that asks to
// change something (a budget, pausing a campaign) goes to the team, since
// every such change is the campaigner's decision.

/** Words that make a message about the client's campaigns or their results. */
const REPORT_WORDS = [
  "קמפיין",
  "דוח",
  "דוחות",
  "לידים",
  "ליד",
  "תוצאות",
  "נתונים",
  "פרסום",
  "מודעות",
  "מודעה",
  "הופעות",
  "קליקים",
  "המרות",
];

/** Words that make the message a request for a change, not a question. */
const CHANGE_WORDS = [
  "תקציב",
  "להעלות",
  "להוריד",
  "לעצור",
  "תעצרו",
  "לכבות",
  "תכבו",
  "להפעיל",
  "תפעילו",
  "לשנות",
  "תשנו",
  "לבטל",
  "תבטלו",
  "להגדיל",
  "להקטין",
];

/** Final letters as their plain form, so "קמפיין" is a prefix of "קמפיינים". */
const PLAIN: Record<string, string> = {
  ך: "כ",
  ם: "מ",
  ן: "נ",
  ף: "פ",
  ץ: "צ",
};

/** The text with final letters made plain. */
function plain(text: string): string {
  return text.replace(/[ךםןףץ]/g, (letter) => PLAIN[letter]);
}

/** The message's words, without punctuation or quotes, final letters plain. */
function words(text: string): Array<string> {
  return plain(text)
    .replace(/["'״׳]/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** The word, or the word after one Hebrew prefix letter, is in the list. */
function hasWord(entries: Array<string>, all: Array<string>): boolean {
  const list = entries.map(plain);
  return all.some(
    (word) =>
      list.some((entry) => word.startsWith(entry)) ||
      (/^[והבלשמכ]/.test(word) &&
        list.some((entry) => word.slice(1).startsWith(entry))),
  );
}

/** A question about the client's campaign results that asks to change nothing. */
export function isCampaignReportQuestion(text: string): boolean {
  const all = words(text);
  return hasWord(REPORT_WORDS, all) && !hasWord(CHANGE_WORDS, all);
}
