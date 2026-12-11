import { assertEquals } from "jsr:@std/assert@1";
import { buildFieldUpdates, resolvedFieldsOf } from "./field-updates.ts";

Deno.test(
  "buildFieldUpdates writes the legacy meeting keys that have data",
  () => {
    const updates = buildFieldUpdates(
      { field_mapping: { date: "11", time: "12", location: "13" } },
      { meeting_date: "2026-12-12", meeting_time: "10:00" },
    );
    assertEquals(updates, [
      { field_id: 11, field_value: "2026-12-12" },
      { field_id: 12, field_value: "10:00" },
    ]);
  },
);

Deno.test(
  "buildFieldUpdates resolves templates and blanks unresolved ones",
  () => {
    const updates = buildFieldUpdates(
      {
        custom_fields: [
          { field_name: "lead_name", value_template: "{{lead_name}}" },
          { field_id: "6", value_template: "{{no_such_field}}" },
          null,
          { field_id: "x", value_template: "skipped: no id or name" },
        ],
      },
      { lead_name: "Dana" },
    );
    assertEquals(updates.length, 2);
    assertEquals(updates[0], { field_name: "lead_name", field_value: "Dana" });
    assertEquals(updates[1].field_id, 6);
    assertEquals(resolvedFieldsOf(updates), { lead_name: "Dana" });
  },
);
