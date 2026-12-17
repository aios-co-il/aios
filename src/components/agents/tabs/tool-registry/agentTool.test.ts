import { toToolPayload } from "./tool-registry-payload";
import { describe, expect, it } from "vitest";
import { EMPTY_TOOL, readAgentTool } from "./agentTool";

describe("tool registry schema boundary", () => {
  it("keeps nested property schemas and valid extension keywords", () => {
    const input = {
      type: "object",
      properties: { question: { type: "string", minLength: 1 } },
      required: ["question"],
      additionalProperties: false,
    };
    expect(
      toToolPayload(EMPTY_TOOL, JSON.stringify(input), "tenant").input_schema,
    ).toEqual(input);
  });
  it("rejects malformed schema keywords before constructing a write", () => {
    for (const input of [
      { type: "object", properties: [] },
      { type: "object", required: [7] },
      { type: "not-a-type" },
      null,
    ]) {
      expect(() =>
        toToolPayload(EMPTY_TOOL, JSON.stringify(input), "tenant"),
      ).toThrow();
    }
  });
  it("rejects stored definitions with invalid handler kinds", () => {
    expect(() =>
      readAgentTool({ ...EMPTY_TOOL, handler_kind: "invalid" }),
    ).toThrow();
  });
});

it("accepts tuple-style array items in input schemas", () => {
  const input = {
    type: "array",
    items: [{ type: "string" }, { type: "number" }],
  };
  expect(
    toToolPayload(EMPTY_TOOL, JSON.stringify(input), "tenant").input_schema,
  ).toEqual(input);
});

it("preserves boolean property and item schemas in stored tools and writes", () => {
  const input = {
    type: "object",
    properties: { blocked: false, values: { type: "array", items: true } },
    additionalProperties: false,
  };

  expect(
    toToolPayload(EMPTY_TOOL, JSON.stringify(input), "tenant").input_schema,
  ).toEqual(input);
  expect(
    readAgentTool({ ...EMPTY_TOOL, input_schema: input }).input_schema,
  ).toEqual(input);
});

it.each(["anyOf", "allOf", "oneOf", "prefixItems"])(
  "rejects invalid types nested inside %s",
  (keyword) => {
    const input = {
      properties: { value: { [keyword]: [{ type: "not-a-type" }] } },
    };

    expect(() =>
      toToolPayload(EMPTY_TOOL, JSON.stringify(input), "tenant"),
    ).toThrow();
  },
);

it.each(["$defs", "definitions", "patternProperties", "dependentSchemas"])(
  "rejects invalid types nested inside %s maps",
  (keyword) => {
    const input = { [keyword]: { value: { type: "not-a-type" } } };

    expect(() =>
      toToolPayload(EMPTY_TOOL, JSON.stringify(input), "tenant"),
    ).toThrow();
  },
);

it.each([
  "not",
  "if",
  "then",
  "else",
  "contains",
  "propertyNames",
  "unevaluatedProperties",
  "unevaluatedItems",
])("rejects invalid types nested inside %s schemas", (keyword) => {
  const input = { [keyword]: { type: "not-a-type" } };

  expect(() =>
    toToolPayload(EMPTY_TOOL, JSON.stringify(input), "tenant"),
  ).toThrow();
});

it("preserves valid compositions and literal objects inside defaults and extensions", () => {
  const input = {
    anyOf: [false, { type: "string" }],
    $defs: { allowed: true },
    default: { type: "not-a-type" },
    "x-example": { nested: { type: "literal-value" } },
  };

  expect(
    toToolPayload(EMPTY_TOOL, JSON.stringify(input), "tenant").input_schema,
  ).toEqual(input);
});
