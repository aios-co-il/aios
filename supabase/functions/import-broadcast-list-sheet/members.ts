// Turning sheet rows into broadcast list members: the mapped name, phone and
// email, one member per phone (or email), and every unmapped column kept as a
// merge field ({{column}}) for templates.
import { fieldKeyFromHeader } from "../_shared/broadcast/template/template-vars.ts";

/** One member row as broadcast_list_add_members takes it. */
export interface ListMember {
  entity_type: "manual";
  name: string | null;
  phone: string | null;
  email: string | null;
  custom_fields: Record<string, string>;
}

/** Digits only, with 972 in front of a local or bare number; null when empty. */
function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) {
    return null;
  }
  let d = String(phone).replace(/[^0-9]/g, "");
  if (!d) {
    return null;
  }
  if (d.startsWith("00")) {
    d = d.slice(2);
  }
  if (d.startsWith("972")) {
    return d;
  }
  if (d.startsWith("0")) {
    return "972" + d.slice(1);
  }
  return d.length >= 9 ? "972" + d : d;
}

/** The column index of each mapped field ("name", "phone", "email"). */
export function mappedColumns(
  headers: Array<string>,
  map: Record<string, string>,
): Record<string, number> {
  const idx: Record<string, number> = {};
  headers.forEach((h, i) => {
    const f = map[h] || map[h.trim()];
    if (f) {
      idx[f] = i;
    }
  });
  return idx;
}

/** The unmapped, non-empty cells of a row, keyed by their merge-field name. */
function customFields(
  headers: Array<string>,
  map: Record<string, string>,
  row: Array<unknown>,
): Record<string, string> {
  const custom_fields: Record<string, string> = {};
  headers.forEach((h, i) => {
    if (map[h] || map[h.trim()]) {
      return;
    }
    const key = fieldKeyFromHeader(h);
    const value = String(row[i] ?? "").trim();
    if (key && value) {
      custom_fields[key] = value;
    }
  });
  return custom_fields;
}

/** The members of the data rows, skipping rows without a contact and repeats. */
export function membersFromRows(
  headers: Array<string>,
  map: Record<string, string>,
  idx: Record<string, number>,
  rows: Array<Array<unknown>>,
): Array<ListMember> {
  const members: Array<ListMember> = [];
  const seen = new Set<string>();
  for (const row of rows.slice(1)) {
    const phone =
      idx.phone !== undefined
        ? normalizePhone(String(row[idx.phone] ?? ""))
        : null;
    const email =
      idx.email !== undefined
        ? String(row[idx.email] ?? "")
            .trim()
            .toLowerCase() || null
        : null;
    const name =
      idx.name !== undefined
        ? String(row[idx.name] ?? "").trim() || null
        : null;
    if (!phone && !email) {
      continue;
    }
    const key = phone || email!;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    members.push({
      entity_type: "manual",
      name,
      phone,
      email,
      custom_fields: customFields(headers, map, row),
    });
  }
  return members;
}
