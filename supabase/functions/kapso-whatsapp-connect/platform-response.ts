// Reading Kapso Platform API answers: the `{ data }` envelope, its errors
// and the phone-number fields AIOS keeps.
import type { KapsoPhoneNumber } from "./platform.ts";

/** The Platform API's answer: `{ data }` on success, `{ error }` on failure. */
export type KapsoEnvelope = { data?: unknown; error?: unknown };

export type KapsoRecord = Record<string, unknown>;

export class KapsoApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** The fields AIOS keeps from a Kapso phone number. */
export function phoneNumberOf(row: KapsoRecord): KapsoPhoneNumber {
  return {
    phone_number_id: String(row.phone_number_id ?? ""),
    customer_id: textOrNull(row.customer_id),
    business_account_id: textOrNull(row.business_account_id),
    display_phone_number: textOrNull(row.display_phone_number),
    verified_name: textOrNull(row.verified_name),
    quality_rating: textOrNull(row.quality_rating),
    is_coexistence:
      typeof row.is_coexistence === "boolean" ? row.is_coexistence : null,
    status: textOrNull(row.status),
  };
}

/** A non-empty string, else null. */
function textOrNull(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

/** True for a plain JSON object. */
export function isRecord(value: unknown): value is KapsoRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/** The envelope's `data` object; a missing one throws, since Kapso answered 2xx without it. */
export function dataRecord(envelope: KapsoEnvelope): KapsoRecord {
  if (!isRecord(envelope.data)) {
    throw new KapsoApiError(502, "kapso_response_without_data");
  }
  return envelope.data;
}

/** A string field Kapso must send; its absence throws instead of storing "undefined". */
export function requiredText(record: KapsoRecord, key: string): string {
  const value = record[key];
  if (typeof value !== "string" && typeof value !== "number") {
    throw new KapsoApiError(502, `kapso_response_without_${key}`);
  }
  return String(value);
}

/** The envelope's `data` list, keeping only objects; a missing list throws. */
export function dataList(envelope: KapsoEnvelope): Array<KapsoRecord> {
  if (!Array.isArray(envelope.data)) {
    throw new KapsoApiError(502, "kapso_response_without_list");
  }
  return envelope.data.filter(isRecord);
}
