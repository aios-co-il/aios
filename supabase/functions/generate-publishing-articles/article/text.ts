/** Hebrew text without niqqud, collapsed spaces and lower case, for comparisons. */
export function normalizeText(value: string) {
  return value
    .replace(/[\u0591-\u05C7]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("he");
}

/** How many times `phrase` appears in `text`, ignoring niqqud, spacing and case. */
export function countPhrase(text: string, phrase: string) {
  const normalizedText = normalizeText(text);
  const normalizedPhrase = normalizeText(phrase);
  if (!normalizedPhrase) {
    return 0;
  }
  return normalizedText.split(normalizedPhrase).length - 1;
}

/** Words across the article's content parts. */
export function wordCountOf(parts: Array<string>) {
  return parts.join(" ").split(/\s+/).filter(Boolean).length;
}
