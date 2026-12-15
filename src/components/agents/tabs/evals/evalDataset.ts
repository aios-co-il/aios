import { z } from "zod";

const evalCase = z.object({ input: z.string(), expected: z.string() });

/** Rows shown by the evaluation editor and case counter. */
export function readEvalDataset(value: unknown) {
  return z
    .array(evalCase.partial({ expected: true }))
    .catch([])
    .parse(value);
}

/** Invalid edited evaluation cases fail before saving. */
export function validateEvalDataset(value: unknown) {
  return z.array(evalCase).parse(value);
}

/** Preserve the eval editor's JSON syntax and array-shape errors. */
export function parseEvalDataset(value: string) {
  let dataset: unknown;
  try {
    dataset = JSON.parse(value);
  } catch {
    throw new Error("JSON לא תקין");
  }

  if (!Array.isArray(dataset)) {
    throw new Error("ה-dataset חייב להיות מערך");
  }

  return validateEvalDataset(dataset);
}
