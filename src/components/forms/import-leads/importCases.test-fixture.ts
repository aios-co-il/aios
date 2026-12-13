import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import { COLUMNS, pick } from "./importColumns.test-fixture";

/** The spreadsheet rows of a case. */
function sheet(r: () => number) {
  const cols = COLUMNS.filter(() => r() < 0.55);
  if (cols.length === 0) {
    cols.push(COLUMNS[0]);
  }
  const count = pick(r, [1, 2, 4, 6, 9]);
  const rows = Array.from({ length: count }, (_, i) =>
    Object.fromEntries(cols.map(([name, gen]) => [name, gen(r, i)])),
  );
  return { columns: cols.map((c) => c[0]), rows };
}

/** Builds one seeded case: the file, what the database holds and the user's steps. */
export function makeImportCase(seed: number) {
  const r = prng(seed * 7919);
  return {
    tenantId: r() < 0.95 ? "tenant-1" : null,
    format: pick(r, [
      "csv",
      "csv",
      "csv",
      "csv",
      "csv",
      "xlsx",
      "xlsx",
      "txt",
      "empty",
    ]),
    sheet: sheet(r),
    customFields: pick(r, [
      [],
      [
        {
          field_key: "phone",
          field_label: "נייד",
          is_required: true,
          is_visible: true,
        },
      ],
      [
        {
          field_key: "notes",
          field_label: "x",
          is_required: false,
          is_visible: false,
        },
      ],
      [
        {
          field_key: "industry",
          field_label: null,
          is_required: true,
          is_visible: true,
        },
      ],
    ]),
    statuses: pick(r, [
      [],
      [{ id: "s1", status_key: "hot", label: "Hot", color: "#f00" }],
    ]),
    tags: pick(r, [[], [{ id: "t1", name: "known", color: "#0f0" }]]),
    agencies: pick(r, [[], [{ id: "ag-1", name: "Agency One" }]]),
    salesPeople: [{ id: "sp-1", full_name: "Avi" }],
    existingLeads: pick(r, [
      [],
      [
        {
          id: "L1",
          company_name: "Dentiq",
          email: "a1@x.com",
          phone: "0501234500",
          status: "won",
          source: "facebook",
          created_at: "2026-01-01T00:00:00Z",
          notes: "",
        },
        { id: "L2", company_name: "Biz 1", email: null, phone: null },
      ],
    ]),
    maxSort: pick(r, [[], [{ sort_order: 4 }], [{ sort_order: null }]]),
    user: r() < 0.93,
    statusInsertError: r() < 0.2,
    upsertError: r() < 0.1,
    insertError: r() < 0.1,
    tagError: r() < 0.2,
    mappingChanges: Array.from({ length: pick(r, [0, 0, 1, 2]) }, () => ({
      row: Math.floor(r() * 6),
      option: Math.floor(r() * 30),
    })),
    agencyPick: pick(r, [null, 0, 1]),
    salesPick: pick(r, [null, 0, 1]),
    backFromMapping: r() < 0.08,
    backFromPreview: r() < 0.1,
    doImport: r() < 0.9,
    closeAtEnd: r() < 0.5,
  };
}
