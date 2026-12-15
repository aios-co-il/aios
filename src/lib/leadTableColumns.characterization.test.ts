import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";

import * as columns from "./leadTableColumns";

const VALUES: Array<unknown> = [
  null,
  undefined,
  "",
  "טקסט",
  "2026-12-11",
  "2026-12-11T10:00:00Z",
  "true",
  "false",
  "[",
  '["a","",3]',
  "[]",
  '{"a":1}',
  0,
  42.5,
  true,
  false,
  ["x", "", 2],
  [],
  { a: 1 },
];
const TYPES = [undefined, "text", "date", "checkbox", "number", "select"];
const KEYS = [
  "contact_name",
  "created_at",
  "phone",
  "files",
  "call_recording",
  "custom_x",
  "table_column:files",
];
const WIDTH_INPUTS: Array<unknown> = [
  null,
  "",
  "nope",
  "[]",
  '{"name":120,"phone":79,"date":801,"bogus":200}',
  '{"status":"150","actions":300.4,"sales_person":-5}',
  { name: 200 },
];

/** Hash a grid of results so the snapshot stays small but covers every case. */
function digest(rows: Array<unknown>) {
  const text = JSON.stringify(rows, (_k, v: unknown) =>
    v === undefined ? "<undefined>" : v,
  );
  return {
    count: rows.length,
    sha: createHash("sha256").update(text).digest("hex"),
  };
}

beforeEach(() => {
  localStorage.clear();
});

describe("leadTableColumns characterization", () => {
  it("keeps every exported constant", () => {
    const constants = Object.fromEntries(
      Object.entries(columns).filter(([, v]) => typeof v !== "function"),
    );
    expect(constants).toMatchSnapshot();
    expect(Object.keys(columns).sort()).toMatchSnapshot();
  });

  it("formats every value and type the same way", () => {
    const rows = VALUES.flatMap((value) =>
      TYPES.map((type) => columns.formatLeadTableFieldValue(value, type)),
    );
    const files = [undefined, null, [], [1], [1, 2]].flatMap((attachments) =>
      [undefined, [], ["a"]].flatMap((links) =>
        [undefined, null, "", "  ", "x"].map((folder) =>
          columns.formatLeadFilesColumn({
            attachments,
            folder_links: links,
            folder_link: folder,
          }),
        ),
      ),
    );
    const custom = [null, "x", [], { a: 1, b: null }].flatMap((formData) =>
      ["a", "b", "c"].map((key) =>
        columns.readLeadCustomColumnValue(formData, key),
      ),
    );
    expect(digest([rows, files, custom])).toMatchSnapshot();
  });

  it("decides visibility the same way", () => {
    const answers = [() => true, () => false, (_k: string, d?: boolean) => !!d];
    const rows = KEYS.flatMap((key) =>
      answers.map((answer) => [
        columns.isLeadTableColumnVisible(key, answer),
        columns.isLeadTableColumnPreferenceKey(key),
      ]),
    );
    const fields = [
      { field_key: "b", field_label: "B", field_type: "text", sort_order: 2 },
      { field_key: "phone", field_label: "P", field_type: "phone" },
      { field_key: "table_column:x", field_label: "X", field_type: "text" },
      { field_key: "a", field_label: "A", field_type: "date", sort_order: 1 },
    ];
    const custom = columns.getLeadTableCustomColumns(
      fields,
      new Set(["phone"]),
    );
    const shown = custom.flatMap((field) =>
      [undefined, true, false].flatMap((isVisible) =>
        answers.map((answer) =>
          columns.isLeadTableCustomColumnVisible(
            { ...field, is_visible: isVisible },
            answer,
          ),
        ),
      ),
    );
    expect(digest([rows, custom, shown])).toMatchSnapshot();
  });

  it("parses, stores and applies widths the same way", () => {
    const parsed = WIDTH_INPUTS.map((input) =>
      columns.parseLeadTableColumnWidths(input as string),
    );
    const stored = WIDTH_INPUTS.map((input) => {
      localStorage.setItem(
        columns.LEAD_TABLE_COLUMN_WIDTHS_STORAGE_KEY,
        String(input),
      );
      return columns.readLeadTableColumnWidths(localStorage);
    });
    columns.writeLeadTableColumnWidths({ name: 150, phone: 90 }, localStorage);
    const written = [
      localStorage.getItem(columns.LEAD_TABLE_COLUMN_WIDTHS_STORAGE_KEY),
      columns.readLeadTableColumnWidths(null),
    ];
    const applied = columns.applyLeadTableColumnWidths(
      [
        { id: "name", width: 100 },
        { id: "phone", width: 100 },
        { id: "other", width: 100 },
      ],
      { name: 150, other: 0 },
    );
    expect(digest([parsed, stored, written, applied])).toMatchSnapshot();
  });
});
