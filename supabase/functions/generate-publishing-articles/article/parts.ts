/** One question and answer of the article's FAQ. */
export type FaqItem = { question: string; answer: string };

/** One step of the article's infographic. */
export type InfographicItem = {
  value: string;
  label: string;
  description: string;
};

/** The first six complete question-and-answer pairs of the model's `faq`. */
export function readFaq(value: unknown): Array<FaqItem> {
  return Array.isArray(value)
    ? value
        .slice(0, 6)
        .map((item) => ({
          question: String(
            (item as Record<string, unknown>)?.question ?? "",
          ).trim(),
          answer: String(
            (item as Record<string, unknown>)?.answer ?? "",
          ).trim(),
        }))
        .filter((item) => item.question && item.answer)
    : [];
}

/** The first five labelled and described items of the model's infographic. */
export function readInfographicItems(value: unknown): Array<InfographicItem> {
  return Array.isArray(value)
    ? value
        .slice(0, 5)
        .map((item) => ({
          value: String((item as Record<string, unknown>)?.value ?? "").trim(),
          label: String((item as Record<string, unknown>)?.label ?? "").trim(),
          description: String(
            (item as Record<string, unknown>)?.description ?? "",
          ).trim(),
        }))
        .filter((item) => item.label && item.description)
    : [];
}
