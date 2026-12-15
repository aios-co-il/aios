import { describe, expect, it } from "vitest";
import { readMcpTools } from "./mcpTools";

describe("mcpTools.test.ts", () => {
  it("keeps named tools and rejects invalid siblings", () => {
    expect(readMcpTools([{ name: "valid" }, { name: 42 }])).toEqual([
      { name: "valid" },
    ]);
  });
});
