/** Browser-local CRM table widths. Column ids match the lead table, not field keys. */
export const LEAD_TABLE_COLUMN_WIDTHS_STORAGE_KEY = "leads-table-column-widths";
export const LEAD_TABLE_COLUMN_WIDTHS_EVENT = "leads-table-column-widths";
export const LEAD_TABLE_COLUMN_MIN_WIDTH = 80;
export const LEAD_TABLE_COLUMN_MAX_WIDTH = 800;

const LEAD_TABLE_WIDTH_COLUMN_IDS = new Set([
  "name",
  "created_at",
  "sales_person",
  "phone",
  "company",
  "campaign_name",
  "source",
  "status",
  "response_status",
  "tags",
  "follow_up_date",
  "actions",
  "email",
  "notes",
  "industry",
  "products",
  "monthly_budget",
  "three_month_budget",
  "estimated_deal_value",
  "proposal_date",
  "won_date",
  "meeting_date",
  "meeting_time",
  "meeting_location",
  "folder_link",
  "lost_reason",
  "files",
  "call_recording",
]);

export function parseLeadTableColumnWidths(
  raw: string | null | undefined,
): Record<string, number> {
  if (!raw) {
    return {};
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const widths: Record<string, number> = {};
    for (const [id, value] of Object.entries(parsed)) {
      if (!LEAD_TABLE_WIDTH_COLUMN_IDS.has(id) && !id.startsWith("cf:")) {
        continue;
      }
      const width = typeof value === "number" ? value : Number(value);
      if (!Number.isFinite(width)) {
        continue;
      }
      widths[id] = Math.round(
        Math.min(
          LEAD_TABLE_COLUMN_MAX_WIDTH,
          Math.max(LEAD_TABLE_COLUMN_MIN_WIDTH, width),
        ),
      );
    }
    return widths;
  } catch {
    return {};
  }
}

let memoryWidths: Record<string, number> | null = null;

export function readLeadTableColumnWidths(
  storage?: Pick<Storage, "getItem"> | null,
): Record<string, number> {
  if (memoryWidths) {
    return memoryWidths;
  }
  try {
    memoryWidths = parseLeadTableColumnWidths(
      storage?.getItem(LEAD_TABLE_COLUMN_WIDTHS_STORAGE_KEY) ?? null,
    );
  } catch {
    memoryWidths = {};
  }
  return memoryWidths;
}

export function writeLeadTableColumnWidths(
  widths: Record<string, number>,
  storage?: Pick<Storage, "setItem"> | null,
): Record<string, number> {
  const clean = parseLeadTableColumnWidths(JSON.stringify(widths));
  memoryWidths = { ...(memoryWidths ?? {}), ...clean };
  try {
    storage?.setItem(
      LEAD_TABLE_COLUMN_WIDTHS_STORAGE_KEY,
      JSON.stringify(memoryWidths),
    );
  } catch {
    // Private mode or a full quota should not block resizing.
  }
  return memoryWidths;
}

export function applyLeadTableColumnWidths<
  T extends { id: string; width: number },
>(columns: Array<T>, saved: Record<string, number>): Array<T> {
  return columns.map((column) => {
    const width = saved[column.id];
    return width ? { ...column, width } : column;
  });
}
