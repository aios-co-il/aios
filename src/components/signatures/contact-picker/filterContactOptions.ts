import type { ContactOption } from "./contactPickerTypes";

/** The options whose name, email, phone or source label holds the search text. */
export function filterContactOptions(
  options: Array<ContactOption>,
  search: string,
): Array<ContactOption> {
  const q = search.trim().toLowerCase();
  if (!q) {
    return options;
  }
  return options.filter(
    (o) =>
      o.name.toLowerCase().includes(q) ||
      o.email.toLowerCase().includes(q) ||
      o.phone?.includes(q) ||
      o.sourceLabel?.toLowerCase().includes(q),
  );
}
