/** Adds the id to the list, or removes it when it is already there. */
export function toggleId(list: Array<string>, id: string): Array<string> {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

interface SelectionSummary {
  ids: Array<string>;
  /** Shown when nothing is selected. */
  emptyLabel: string;
  /** Label of the "none" option, listed first when selected. */
  noneLabel?: string;
  /** Text before the labels, such as "הסתר: ". */
  prefix?: string;
  lookup: (id: string) => string | undefined;
}

/** Up to two selected labels, then "+N" for the rest. */
export function summarizeSelection({
  ids,
  emptyLabel,
  noneLabel,
  prefix = "",
  lookup,
}: SelectionSummary): string {
  if (ids.length === 0) {
    return emptyLabel;
  }
  const labels: Array<string> = [];
  const rest =
    noneLabel === undefined ? ids : ids.filter((id) => id !== "none");
  if (noneLabel !== undefined && ids.includes("none")) {
    labels.push(noneLabel);
  }
  labels.push(...(rest.map(lookup).filter(Boolean) as Array<string>));
  if (labels.length <= 2) {
    return `${prefix}${labels.join(", ")}`;
  }
  return `${prefix}${labels.slice(0, 2).join(", ")} +${labels.length - 2}`;
}

/** Options whose label contains the search, case-insensitively. */
export function matchSearch<T>(
  options: Array<T>,
  search: string,
  labelOf: (option: T) => string,
): Array<T> {
  if (!search.trim()) {
    return options;
  }
  const searchLower = search.toLowerCase();
  return options.filter((option) =>
    labelOf(option).toLowerCase().includes(searchLower),
  );
}
