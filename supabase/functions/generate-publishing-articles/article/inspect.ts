import type { GeneratedArticle } from "../types.ts";
import { hardenArticle } from "./harden.ts";
import {
  type FaqItem,
  type InfographicItem,
  readFaq,
  readInfographicItems,
} from "./parts.ts";
import { countPhrase, normalizeText, wordCountOf } from "./text.ts";

/** Openers that mark generic copy; an article containing one goes back for a rewrite. */
const BOILERPLATE = [
  "בעולם המודרני",
  "בעידן הדיגיטלי",
  "אין ספק ש",
  "במאמר זה",
  "לסיכום, ניתן לומר",
];

/** A hardened article with the fields to store and the checks it still fails. */
export type InspectedArticle = {
  title: string;
  excerpt: string;
  content: Array<string>;
  faq: Array<FaqItem>;
  infographic: { title: string; items: Array<InfographicItem> };
  wordCount: number;
  failures: Array<string>;
  hardened: GeneratedArticle;
};

/** Hardens the candidate, then lists every quality check it still fails. */
export function inspectArticle(
  candidate: GeneratedArticle,
  keyword: string,
): InspectedArticle {
  const hardened = hardenArticle(candidate, keyword);
  const title = String(hardened.title ?? "").trim();
  const excerpt = String(hardened.excerpt ?? "").trim();
  const content = Array.isArray(hardened.content)
    ? hardened.content.map((part) => String(part).trim()).filter(Boolean)
    : [];
  const faq = readFaq(hardened.faq);
  const rawInfographic = hardened.infographic as Record<string, unknown> | null;
  const infographicItems = readInfographicItems(rawInfographic?.items);
  const wordCount = wordCountOf(content);
  return {
    title,
    excerpt,
    content,
    faq,
    infographic: {
      title: String(rawInfographic?.title ?? "").trim(),
      items: infographicItems,
    },
    wordCount,
    failures: articleFailures({
      title,
      excerpt,
      content,
      faq,
      infographicItems,
      wordCount,
      keyword,
    }),
    hardened,
  };
}

/** The failed checks, in the order the repair prompt names them. */
function articleFailures(article: {
  title: string;
  excerpt: string;
  content: Array<string>;
  faq: Array<FaqItem>;
  infographicItems: Array<InfographicItem>;
  wordCount: number;
  keyword: string;
}) {
  const { title, excerpt, content, faq, infographicItems, wordCount, keyword } =
    article;
  const contentBody = content.join(" ");
  const headingCount = content.filter((part) => part.startsWith("## ")).length;
  return [
    ...(!title ? ["title_missing"] : []),
    ...(!excerpt ? ["excerpt_missing"] : []),
    ...(content.length < 10 ? [`content_parts:${content.length}`] : []),
    ...(wordCount < 500 ? [`word_count:${wordCount}`] : []),
    ...(headingCount < 4 ? [`heading_count:${headingCount}`] : []),
    ...(!content.some((part) => part.startsWith("LIST: "))
      ? ["list_missing"]
      : []),
    ...(!content.some((part) => part.startsWith("TIP: "))
      ? ["tip_missing"]
      : []),
    ...(faq.length < 4 ? [`faq_count:${faq.length}`] : []),
    ...(infographicItems.length < 3
      ? [`infographic_items:${infographicItems.length}`]
      : []),
    ...(new Set(content.map(normalizeText)).size !== content.length
      ? ["duplicate_content_parts"]
      : []),
    ...(BOILERPLATE.some((phrase) =>
      normalizeText(contentBody).includes(normalizeText(phrase)),
    )
      ? ["boilerplate"]
      : []),
    ...(keyword && countPhrase(contentBody, keyword) !== 1
      ? [`keyword_count:${countPhrase(contentBody, keyword)}`]
      : []),
  ];
}
