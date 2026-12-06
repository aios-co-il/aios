import { assertEquals } from "jsr:@std/assert";

import {
  applyFieldMappings,
  formFieldMappings,
  formLeadFields,
  leadContactFields,
  mappedFieldValue,
} from "./form-field-mappings.ts";

/** A form whose fields have Hebrew keys, saved the way the form settings save it. */
const hebrewForm = {
  agency_id: "agency-1",
  field_mappings: { שם_מלא: "contact_name", מספר_טלפון: "phone" },
};

const hebrewAnswers = { שם_מלא: "דנה כהן", מספר_טלפון: "+972501234567" };

Deno.test("formFieldMappings", async (t) => {
  await t.step("reads the saved field_mappings", () => {
    assertEquals(formFieldMappings(hebrewForm), hebrewForm.field_mappings);
  });

  await t.step("ignores a form with no saved mapping", () => {
    assertEquals(formFieldMappings({ fields: { full_name: "phone" } }), {});
    assertEquals(formFieldMappings(null), {});
  });

  await t.step("drops entries that are not column names", () => {
    assertEquals(
      formFieldMappings({ field_mappings: { a: "phone", b: "", c: 3 } }),
      { a: "phone" },
    );
  });
});

Deno.test("mappedFieldValue", async (t) => {
  const mappings = formFieldMappings(hebrewForm);

  await t.step("finds the name and phone behind Hebrew keys", () => {
    assertEquals(
      mappedFieldValue(hebrewAnswers, mappings, "contact_name"),
      "דנה כהן",
    );
    assertEquals(
      mappedFieldValue(hebrewAnswers, mappings, "phone"),
      "+972501234567",
    );
  });

  await t.step("returns empty for an unmapped or unanswered column", () => {
    assertEquals(mappedFieldValue(hebrewAnswers, mappings, "email"), "");
    assertEquals(
      mappedFieldValue({ שם_מלא: "" }, mappings, "contact_name"),
      "",
    );
  });
});

Deno.test("leadContactFields", async (t) => {
  await t.step("uses the mapped Hebrew phone for dedupe", () => {
    assertEquals(
      leadContactFields(hebrewAnswers, formFieldMappings(hebrewForm)),
      { phone: "+972501234567", email: "" },
    );
  });

  await t.step("falls back to the standard Facebook keys", () => {
    assertEquals(
      leadContactFields({ phone_number: "0501234567", email: "a@b.co" }, {}),
      { phone: "0501234567", email: "a@b.co" },
    );
  });
});

Deno.test("formLeadFields", async (t) => {
  await t.step("ignores the old fields key the sync used to read", () => {
    const form = { fields: { שם_מלא: "contact_name" } };

    assertEquals(formLeadFields(form, hebrewAnswers), {
      fieldMappings: {},
      phone: "",
      email: "",
    });
  });

  await t.step("returns the saved mapping with the mapped contact", () => {
    assertEquals(formLeadFields(hebrewForm, hebrewAnswers), {
      fieldMappings: hebrewForm.field_mappings,
      phone: "+972501234567",
      email: "",
    });
  });
});

Deno.test("applyFieldMappings", async (t) => {
  await t.step("fills name and phone from Hebrew keys", () => {
    const leadRecord: Record<string, unknown> = { notes: "Form ID: 1" };

    applyFieldMappings(
      leadRecord,
      hebrewAnswers,
      formFieldMappings(hebrewForm),
    );

    assertEquals(leadRecord, {
      notes: "Form ID: 1",
      contact_name: "דנה כהן",
      phone: "+972501234567",
    });
  });

  await t.step("appends notes and skips skipped or empty fields", () => {
    const leadRecord: Record<string, unknown> = { notes: "Form ID: 1" };

    applyFieldMappings(
      leadRecord,
      { city: "חיפה", age: "30", job: "" },
      { city: "notes", age: "skip", job: "industry" },
    );

    assertEquals(leadRecord, { notes: "Form ID: 1\ncity: חיפה" });
  });
});

Deno.test("dedupe phone matches the stored phone", async (t) => {
  await t.step("uses the same answer when two fields map to phone", () => {
    const answers = { phone_number: "0501111111", alternate: "0502222222" };
    const mappings = { phone_number: "phone", alternate: "phone" };
    const leadRecord: Record<string, unknown> = {};

    applyFieldMappings(leadRecord, answers, mappings);

    assertEquals(leadContactFields(answers, mappings).phone, leadRecord.phone);
  });
});
