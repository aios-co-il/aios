import { countPhrase, normalizeText } from "./text.ts";

/** Removes every keyword occurrence from the content, then writes it once into the second body paragraph. */
export function placeKeywordOnce(content: Array<string>, keyword: string) {
  for (let index = 0; index < content.length; index += 1) {
    content[index] = stripKeyword(content[index], keyword);
  }
  const bodyIndexes = content
    .map((part, index) => ({ part, index }))
    .filter(
      ({ part }) =>
        !part.startsWith("## ") &&
        !part.startsWith("LIST: ") &&
        !part.startsWith("TIP: ") &&
        part.length > 20,
    );
  if (bodyIndexes.length) {
    const target = bodyIndexes[Math.min(1, bodyIndexes.length - 1)];
    content[target.index] =
      `${stripKeyword(target.part, keyword).replace(/\.*\s*$/, "")}. כשבוחנים ${keyword}, חשוב להסתכל על התהליך ולא רק על השורה התחתונה.`;
  }
}

/** The part with each keyword occurrence replaced by "הנושא". */
function stripKeyword(part: string, keyword: string) {
  const normalizedKeyword = normalizeText(keyword);
  if (!normalizedKeyword) {
    return part;
  }
  // Rebuild the part without keyword occurrences using normalized matching windows.
  let output = part;
  while (countPhrase(output, keyword) > 0) {
    const normalized = normalizeText(output);
    const at = normalized.indexOf(normalizedKeyword);
    if (at < 0) {
      break;
    }
    // Approximate raw splice by regex fallback first.
    const pattern = new RegExp(
      keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i",
    );
    if (pattern.test(output)) {
      output = output.replace(pattern, "הנושא");
      continue;
    }
    break;
  }
  return output.replace(/\s+/g, " ").trim();
}
