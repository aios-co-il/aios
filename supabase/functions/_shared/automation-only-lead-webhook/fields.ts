/** The screening answers a lead webhook carries, in whichever shape it sent them. */
import { filterScreeningAnswers, parseQaText } from "../lead-routing.ts";
import { asRecord, stringRecord } from "./record.ts";

const coerceScreeningRecord = (value: unknown): Record<string, string> => {
  if (typeof value === "string" && value.trim()) {
    return parseQaText(value);
  }
  return filterScreeningAnswers(stringRecord(value));
};

/**
 * The first non-empty answer set among form_data, answers and
 * questions_and_answers (body first, then payload), else Meta field_data,
 * else the payload's own screening keys.
 */
export function fieldDataFromLeadWebhookBody(
  body: Record<string, unknown>,
  payload: Record<string, unknown>,
): Record<string, string> {
  for (const candidate of [
    body.form_data,
    body.answers,
    body.questions_and_answers,
    payload.form_data,
    payload.answers,
    payload.questions_and_answers,
  ]) {
    const parsed = coerceScreeningRecord(candidate);
    if (Object.keys(parsed).length) {
      return parsed;
    }
  }

  const fieldData = body.field_data ?? payload.field_data;
  if (Array.isArray(fieldData)) {
    return filterScreeningAnswers(
      Object.fromEntries(
        fieldData
          .map((field) => asRecord(field))
          .map((field) => {
            const values = Array.isArray(field.values) ? field.values : [];
            return [
              String(field.name ?? ""),
              String(values[0] ?? field.value ?? ""),
            ] as const;
          })
          .filter(([key, value]) => key && value),
      ),
    );
  }

  return filterScreeningAnswers(stringRecord(payload));
}
