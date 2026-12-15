import type { GeneratedArticle } from "../types.ts";
import {
  BOILERPLATE_REPLACEMENTS,
  FALLBACK_INFOGRAPHIC_ITEMS,
  FALLBACK_LIST,
  FALLBACK_TIP,
  fallbackFaqItem,
} from "./fallbacks.ts";
import { placeKeywordOnce } from "./keyword.ts";
import { readFaq, readInfographicItems } from "./parts.ts";
import { normalizeText } from "./text.ts";

const DEFAULT_INFOGRAPHIC_TITLE = "הדברים החשובים בקצרה";

/** Deterministic repairs the model keeps missing: keyword once, LIST, TIP, length. */
export function hardenArticle(
  candidate: GeneratedArticle,
  keyword: string,
): GeneratedArticle {
  const content = Array.isArray(candidate.content)
    ? candidate.content.map((part) => String(part).trim()).filter(Boolean)
    : [];
  const faq = readFaq(candidate.faq);
  const rawInfographic = (candidate.infographic ?? {}) as Record<
    string,
    unknown
  >;
  let infographicItems = readInfographicItems(rawInfographic.items);

  insertMissingBlocks(content);
  replaceBoilerplate(content);
  removeDuplicateParts(content);
  if (infographicItems.length < 3) {
    infographicItems = [
      ...FALLBACK_INFOGRAPHIC_ITEMS,
      ...infographicItems,
    ].slice(0, 5);
  }
  while (faq.length < 4) {
    faq.push(fallbackFaqItem(faq.length + 1));
  }
  if (keyword) {
    placeKeywordOnce(content, keyword);
  }

  return {
    ...candidate,
    title: String(candidate.title ?? "").trim(),
    excerpt: String(candidate.excerpt ?? "").trim(),
    content,
    faq,
    infographic: {
      title:
        String(rawInfographic.title ?? DEFAULT_INFOGRAPHIC_TITLE).trim() ||
        DEFAULT_INFOGRAPHIC_TITLE,
      items: infographicItems,
    },
  };
}

/** Adds the required LIST and TIP parts when the model left them out. */
function insertMissingBlocks(content: Array<string>) {
  if (!content.some((part) => part.startsWith("LIST: "))) {
    content.splice(Math.min(4, content.length), 0, FALLBACK_LIST);
  }
  if (!content.some((part) => part.startsWith("TIP: "))) {
    content.splice(Math.min(6, content.length), 0, FALLBACK_TIP);
  }
}

/** Swaps the known clichés for plain words and collapses spacing. */
function replaceBoilerplate(content: Array<string>) {
  for (let index = 0; index < content.length; index += 1) {
    content[index] = BOILERPLATE_REPLACEMENTS.reduce(
      (part, [pattern, replacement]) => part.replace(pattern, replacement),
      content[index],
    )
      .replace(/\s+/g, " ")
      .trim();
  }
}

/** Drops empty parts and repeats, keeping the last copy of each. */
function removeDuplicateParts(content: Array<string>) {
  const seenParts = new Set<string>();
  for (let index = content.length - 1; index >= 0; index -= 1) {
    const key = normalizeText(content[index]);
    if (!key || seenParts.has(key)) {
      content.splice(index, 1);
      continue;
    }
    seenParts.add(key);
  }
}
