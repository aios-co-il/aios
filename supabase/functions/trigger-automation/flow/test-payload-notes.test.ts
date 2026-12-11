import { assertEquals } from "jsr:@std/assert@1";
import { addFacebookFieldsFromNotes } from "./test-payload-notes.ts";

const NOTES = [
  "--- שדות טופס פייסבוק ---",
  "leadgen_id: 123",
  "Form ID: 9",
  "fb_name: Dana ",
  "city: Tel Aviv",
  "fb_budget: 5000",
  "no colon here",
].join("\n");

Deno.test("a test run reads form fields from the notes as fb_ keys", () => {
  const payload: Record<string, unknown> = {
    test: true,
    notes: NOTES,
    fb_budget: "kept",
  };
  addFacebookFieldsFromNotes(payload);
  assertEquals(payload, {
    test: true,
    notes: NOTES,
    fb_budget: "kept",
    fb_name: "Dana",
    fb_city: "Tel Aviv",
  });
});

Deno.test("a live run leaves the payload as it is", () => {
  const payload = { notes: NOTES };
  addFacebookFieldsFromNotes(payload);
  assertEquals(payload, { notes: NOTES });
});
