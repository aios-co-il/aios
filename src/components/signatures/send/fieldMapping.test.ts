import { describe, expect, it } from "vitest";
import type { DocumentField } from "@/components/signatures/signatureFieldTypes";
import { initialFieldMap, initialFieldRequired } from "./fieldMapping";

function field(over: Partial<DocumentField>): DocumentField {
  return {
    id: over.type ?? "f",
    type: "text",
    label: "",
    position: { page: 1, x: 0, y: 0, width: 1, height: 1 },
    ...over,
  };
}

describe("initialFieldMap", () => {
  it("skips signature fields and maps contact fields to their own type", () => {
    const map = initialFieldMap([
      field({ id: "s", type: "signature" }),
      field({ id: "p", type: "phone" }),
      field({ id: "t", type: "text" }),
      field({ id: "d", type: "date" }),
    ]);
    expect(map).toEqual({ p: "phone", t: "none", d: "none" });
  });

  it("uses the stored autofill, and none overrides the type", () => {
    const map = initialFieldMap([
      field({ id: "a", type: "text", autofill: "company_name" }),
      field({ id: "b", type: "phone", autofill: "none" }),
    ]);
    expect(map).toEqual({ a: "company_name", b: "none" });
  });
});

describe("initialFieldRequired", () => {
  it("marks only fields stored as required", () => {
    expect(
      initialFieldRequired([
        field({ id: "a", required: true }),
        field({ id: "b" }),
        field({ id: "c", type: "signature", required: true }),
      ]),
    ).toEqual({ a: true, b: false, c: true });
  });
});
