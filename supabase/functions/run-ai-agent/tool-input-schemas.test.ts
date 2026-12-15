import { describe, it } from "jsr:@std/testing@1/bdd";
import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
  nullableToolTextSchema,
  optionalToolNumberSchema,
  toolStringListSchema,
  toolBooleanSchema,
} from "./tool-input-schemas.ts";

describe("tool input conventions", () => {
  it("retains numeric text and distinguishes absent fields from explicit clears", () => {
    const schema = toolInputObjectSchema.pipe(
      z.object({
        name: optionalToolTextSchema,
        notes: nullableToolTextSchema,
        limit: optionalToolNumberSchema,
        duration: optionalToolNumberSchema.nullable(),
      }),
    );
    assertEquals(
      schema.parse({ name: 7, limit: " 12 ", notes: null, duration: null }),
      { name: "7", limit: 12, notes: null, duration: null },
    );
    assertEquals(
      schema.parse({ name: true, limit: "", notes: {}, duration: "x" }),
      {
        name: undefined,
        limit: undefined,
        notes: undefined,
        duration: undefined,
      },
    );
    assertEquals(schema.parse([]), {});
  });
  it("keeps string-list filtering and quoted boolean compatibility", () => {
    const schema = z.object({
      skills: toolStringListSchema,
      active: toolBooleanSchema,
    });
    assertEquals(schema.parse({ skills: ["a", 2, "b"], active: "false" }), {
      skills: ["a", "b"],
      active: false,
    });
    assertEquals(schema.parse({ active: "true" }), { active: true });
    for (const active of [null, 1, "yes"]) {
      assertThrows(() => schema.parse({ active }));
    }
  });
});
