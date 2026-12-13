/** The query table's language filter. */
export type LangFilter = "all" | "he" | "en";

const HEBREW_REGEX = /[֐-׿]/;
const ENGLISH_REGEX = /[A-Za-z]/;

/** One query's text, as the language helpers read it. */
type QueryText = { query: string };

/** How many queries are Hebrew, English (no Hebrew letters) and in total. */
export function languageCounts(queries: Array<QueryText>) {
  let he = 0;
  let en = 0;
  for (const row of queries) {
    const text = row.query || "";
    if (HEBREW_REGEX.test(text)) {
      he++;
    } else if (ENGLISH_REGEX.test(text)) {
      en++;
    }
  }
  return { he, en, all: queries.length };
}

/** Whether a query passes the language filter. */
export function matchesLanguage(query: string, filter: LangFilter): boolean {
  const text = query || "";
  if (filter === "he") {
    return HEBREW_REGEX.test(text);
  }
  if (filter === "en") {
    return ENGLISH_REGEX.test(text) && !HEBREW_REGEX.test(text);
  }
  return true;
}
