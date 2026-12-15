import { describe, expect, it } from "vitest";
import { EMPTY_TOOL, toToolPayload, readAgentTool } from "./agentTool";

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
