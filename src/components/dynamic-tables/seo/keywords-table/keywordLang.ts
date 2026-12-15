import type { SeoKeyword } from "./seoKeyword";

const HEBREW_REGEX = /[֐-׿]/;
const ENGLISH_REGEX = /[A-Za-z]/;

/** The keyword language filter. */
export type LangFilter = "all" | "he" | "en";

/** Whether a keyword passes the language filter; English means no Hebrew letters. */
export function matchesLang(keyword: string, lang: LangFilter): boolean {
  if (lang === "all") {
    return true;
  }
  if (lang === "he") {
    return HEBREW_REGEX.test(keyword);
  }
  if (lang === "en") {
    return ENGLISH_REGEX.test(keyword) && !HEBREW_REGEX.test(keyword);
  }
  return true;
}

/** How many keywords hold Hebrew, how many only English letters, and the total. */
export function countKeywordLangs(rows: Array<SeoKeyword>): {
  he: number;
  en: number;
  all: number;
} {
  let he = 0;
  let en = 0;
  for (const kw of rows) {
    const k = String(kw.keyword || "");
    if (HEBREW_REGEX.test(k)) {
      he++;
    } else if (ENGLISH_REGEX.test(k)) {
      en++;
    }
  }
  return { he, en, all: rows.length };
}
