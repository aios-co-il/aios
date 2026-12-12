import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** Picks one item with the generator. */
export function pick<T>(r: () => number, items: Array<T>): T {
  return items[Math.floor(r() * items.length)];
}

/** One saved form mapping. */
function mapping(r: () => number, i: number) {
  return {
    field_mappings: pick(r, [{}, { full_name: "contact_name", x: "skip" }]),
    agency_id: pick(r, [null, "ag-1", "ag-9"]),
    client_id: pick(r, [undefined, null, "cl-1"]),
    create_crm_lead: pick(r, [undefined, false, true]),
    sales_person_id: pick(r, [null, "sp-1"]),
    sales_person_ids: pick(r, [undefined, ["sp-2"], ["sp-1", "sp-2"]]),
    tag_id: pick(r, [null, "tg-1"]),
    form_name: pick(r, [undefined, `Form ${i}`]),
    page_id: pick(r, [undefined, "p1"]),
  };
}

/** The pages answer of get-facebook-forms. */
function pagesAnswer(r: () => number) {
  const count = pick(r, [0, 2, 3, 3, 3, 12]);
  const pages = Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Page ${String.fromCharCode(65 + i)}`,
    access_token: r() < 0.9 ? `pt${i + 1}` : undefined,
  }));
  return pick(r, [
    { data: { pages }, error: null },
    { data: { pages }, error: null },
    { data: { pages }, error: null },
    { data: { pages }, error: null },
    { data: { pages }, error: null },
    { data: { pages }, error: null },
    {
      data: { error: "Session has expired", details: { code: 190 } },
      error: null,
    },
    { data: null, error: { message: "boom" } },
  ]);
}

/** Builds one seeded case of props, backend answers and user steps. */
export function makeMappingCase(seed: number) {
  const r = prng(seed * 104729);
  const mapped = pick(r, [0, 1, 2, 2]);
  const forms = Array.from({ length: pick(r, [0, 1, 1, 1, 2, 2]) }, (_, i) => ({
    id: i === 0 && r() < 0.5 ? "f0" : `nf${i}`,
    name: `Lead form ${i}`,
    status: pick(r, ["ACTIVE", "ARCHIVED"]),
    fields: [
      { key: "full_name", label: "Name", type: "TEXT" },
      { key: "phone_number", label: "Phone", type: "PHONE" },
      { key: "q1", label: "Budget?", type: "CUSTOM" },
    ].slice(0, 1 + Math.floor(r() * 3)),
  }));
  return {
    props: {
      tenantId: "tenant-1",
      integrationId: r() < 0.9 ? "int-1" : null,
      accessToken: r() < 0.85 ? "tok" : null,
      sharedFromIntegrationId: pick(r, [undefined, undefined, "src-1"]),
      agencies: [{ id: "ag-1", name: "Agency One" }],
      salesPeople: pick(r, [
        [],
        [
          { id: "sp-1", full_name: "Dana" },
          { id: "sp-2", full_name: "Avi" },
        ],
      ]),
      tags: [{ id: "tg-1", name: "Hot", color: "#f00" }],
    },
    sourceKey: pick(r, [null, "srctok"]),
    pages: pagesAnswer(r),
    forms,
    settings:
      r() < 0.2
        ? null
        : pick(r, [
            {
              page_id: pick(r, [undefined, "p1", "p2"]),
              form_mappings: Object.fromEntries(
                Array.from({ length: mapped }, (_, i) => [
                  i === 0 ? "f0" : `f${i}`,
                  mapping(r, i),
                ]),
              ),
            },
          ]),
    updateError: r() < 0.15,
    subscribeError: r() < 0.25,
    confirmYes: r() < 0.6,
    listAction: pick(r, ["none", "edit", "delete", "add"]),
    manualPage: pick(r, [
      null,
      null,
      null,
      { id: " 777 ", token: "mt" },
      { id: "777", token: " " },
    ]),
    pagePick: pick(r, [null, 0, 0, 1]),
    pageSearch: pick(r, ["", "page b"]),
    formPick: pick(r, [null, 0, 0, 1]),
    fieldPick: pick(r, [null, 2, 4]),
    agencyPick: pick(r, [null, 0, 1]),
    clientPick: pick(r, [null, 0, 1]),
    toggleCrm: r() < 0.4,
    salesToggles: pick(r, [[], [0], [1, 0], [0, 0]]),
    clearSales: r() < 0.2,
    tagPick: pick(r, [null, null, 0, 1]),
    finish: pick(r, ["save", "save", "save", "cancel", "none"]),
  };
}
