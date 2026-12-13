/** Seeded rows, tenants and steps for the lead table columns dialog's characterization test. */
import { act, fireEvent } from "@testing-library/react";
import { db, type Row } from "./columnsDb.test-fixture";

/** A small seeded PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks one item of `list`. */
export function pick<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** The tenant `useCurrentTenant` returns, changed by the reprop step. */
export const tenant = { id: null as string | null };

export const TENANTS = ["t1", "t1", "t2", null];

const KEYS = [
  "table_column:created_at",
  "table_column:phone",
  "table_column:tags",
  "table_column:contact_name",
  "table_column:budget",
  "table_column:products",
  "table_column:industry",
  "follow_up_date",
  "created_at",
  "phone",
  "company_name",
  "budget",
  "city",
  "notes_extra",
  "contact_name",
];

/** Seeded `custom_fields` rows across both tenants and entity types. */
export function seededRows(r: () => number): Array<Row> {
  const n = Math.floor(r() * 14);
  return Array.from({ length: n }, (_, i) => ({
    id: `f${i}`,
    tenant_id: pick(r, ["t1", "t1", "t2"]),
    entity_type: pick(r, ["lead", "lead", "lead", "client"]),
    field_key: pick(r, KEYS),
    field_label: pick(r, ["תקציב", "City", "עיר", "", "הערות"]),
    field_type: pick(r, ["text", "number", "select"]),
    is_required: r() < 0.2,
    is_visible: r() < 0.6,
    options: null,
    sort_order: Math.floor(r() * 4),
  }));
}

/** Plays one seeded step and returns what it did. */
export function step(r: () => number, reprop: () => void): string {
  const roll = r();
  if (roll < 0.15 && db.held.length > 0) {
    const i = Math.floor(r() * db.held.length);
    const [held] = db.held.splice(i, 1);
    act(() => held.release());
    return `release ${i}`;
  }
  if (roll < 0.19) {
    act(() => reprop());
    return `tenant ${String(tenant.id)}`;
  }
  if (roll < 0.24) {
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: "Escape",
    });
    return "escape";
  }
  const clickable = Array.from(
    document.body.querySelectorAll<HTMLElement>("button, label"),
  );
  if (clickable.length === 0) {
    return "nothing";
  }
  const i = Math.floor(r() * clickable.length);
  fireEvent.click(clickable[i]);
  return `click ${i} ${clickable[i].textContent ?? ""}`;
}
