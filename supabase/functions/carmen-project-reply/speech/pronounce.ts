/**
 * Terms said the org's way before text-to-speech: the org's carmen_pronunciations first, then the
 * built-in marketing terms it does not override (the same dictionary the live voice and the
 * videos use). A term matches as a whole word, also after up to two Hebrew prefix letters or a
 * maqaf (וה-Meta, לליד), and Latin terms in any case. A note in brackets after a spoken form
 * ("לִיד (פְּנִיָּה שֶׁל לָקוֹחַ)") is for the live voice's model, not said.
 */
import type { Pronunciation } from "../../_shared/carmen/pronunciations/dictionary.ts";
import { BUILT_IN_PRONUNCIATIONS } from "../../_shared/carmen/pronunciations/built-in.ts";

/** A letter, digit or point next to a term means it is part of another word. */
const WORD_CHAR = String.raw`[\p{L}\p{N}\p{M}]`;

/** The text with every term of the org's and the built-in dictionary in its spoken form. */
export function sayTerms(text: string, own: Array<Pronunciation>): string {
  return dictionary(own).reduce(
    (out, { term, spoken }) =>
      out.replace(
        new RegExp(
          `(?<!${WORD_CHAR})([והבכלמש]{0,2}-?)${escaped(term)}(?!${WORD_CHAR})`,
          "giu",
        ),
        (_, prefix: string) => `${prefix.replace(/-$/, "")}${spoken}`,
      ),
    text,
  );
}

/** The org's entries and the built-ins they leave, longest term first (לידים before ליד). */
export function dictionary(own: Array<Pronunciation>): Array<Pronunciation> {
  const owned = new Set(own.map(({ term }) => key(term)));
  return [
    ...own,
    ...BUILT_IN_PRONUNCIATIONS.filter(({ term }) => !owned.has(key(term))),
  ]
    .map(({ term, spoken }) => ({
      term: term.trim(),
      spoken: spoken.replace(/\s*\([^)]*\)/g, "").trim(),
    }))
    .filter(({ term, spoken }) => term && spoken)
    .sort((a, b) => b.term.length - a.term.length);
}

/** The term as the dictionary keys it (carmen_pronunciations.term_key). */
function key(term: string): string {
  return term.trim().toLowerCase();
}

/** The term as a pattern that matches only itself; its spaces match any run of spaces. */
function escaped(term: string): string {
  return term
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, String.raw`\s+`);
}
