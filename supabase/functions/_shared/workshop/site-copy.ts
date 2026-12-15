import { textOf, attr, unique } from "./site-html.ts";

/** The page's headings, its longer paragraphs and its button labels, cleaned and capped. */
export function siteCopy(page: string) {
  const headings = unique(
    [...page.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)]
      .map((m) => textOf(m[1]))
      .filter((t) => t.length >= 3 && t.length <= 140),
  ).slice(0, 10);

  const copy = unique(
    [...page.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => textOf(m[1]))
      .filter((t) => t.length >= 40),
  )
    .slice(0, 6)
    .map((t) => (t.length > 280 ? `${t.slice(0, 277)}...` : t));

  const buttons = unique(
    [
      ...[...page.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/gi)].map((m) =>
        textOf(m[1]),
      ),
      ...[...page.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)]
        .filter((m) => /(btn|button|cta)/i.test(attr(`<a ${m[1]}>`, "class")))
        .map((m) => textOf(m[2])),
    ].filter((t) => t.length >= 2 && t.length <= 40),
  ).slice(0, 6);
  return { headings, copy, buttons };
}
