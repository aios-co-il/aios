/**
 * The rows of one seeded merge-duplicate-leads world: the tenant's leads
 * (phones in every format, some shared) and the rows hanging off each lead.
 */
import { pick } from "../_shared/testing/seeded.ts";

export const TENANT = "11111111-1111-4111-8111-111111111111";
export const OTHER = "22222222-2222-4222-8222-222222222222";
export const USER = "33333333-3333-4333-8333-333333333333";
export type Row = Record<string, unknown>;

const PHONES = [
  "050-1234567",
  "0501234567",
  "+972 50 123 4567",
  "0527654321",
  "03-1234567",
  "031234567",
  "1234-5678",
  "12345678",
  "1234 5678 9012 3456",
  "1234567890123456",
];
export const MOVED = [
  "lead_updates",
  "tasks",
  "chat_messages",
  "lead_source_events",
];

/** The tenant's leads, some of them sharing a phone. */
export function leads(rnd: () => number): Array<Row> {
  return Array.from({ length: 1 + Math.floor(rnd() * 6) }, (_, i) => ({
    id: `lead-${i}`,
    tenant_id: rnd() < 0.9 ? TENANT : OTHER,
    company_name: pick(rnd, [null, "", "A", "Acme", "Acme Dental Ltd"]),
    phone: rnd() < 0.1 ? pick(rnd, [null, "", "12345"]) : pick(rnd, PHONES),
    status: "new",
    response_status: pick(rnd, [
      null,
      "custom_1",
      "customer",
      "interested",
      "no_answer",
    ]),
    created_at: `2026-11-0${1 + Math.floor(rnd() * 9)}T08:00:00Z`,
    updated_at: "2026-11-20T08:00:00Z",
  }));
}

/** Rows on the leads: tags, updates, tasks, messages and source events. */
export function hanging(
  rnd: () => number,
  ids: Array<string>,
): Record<string, Array<Row>> {
  const out: Record<string, Array<Row>> = { chat_contact_tags: [] };
  for (const table of MOVED) {
    out[table] = ids
      .filter(() => rnd() < 0.4)
      .map((id, i) => ({ id: `${table}-${i}`, lead_id: id }));
  }
  for (const id of ids.filter(() => rnd() < 0.4)) {
    out.chat_contact_tags.push({
      id: `tag-row-${id}`,
      lead_id: id,
      tag_id: pick(rnd, ["t1", "t2"]),
      user_id: USER,
      tenant_id: TENANT,
    });
  }
  return out;
}
