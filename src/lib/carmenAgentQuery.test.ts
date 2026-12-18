import { describe, expect, it } from "vitest";
import { carmenAgentQueryKey } from "./carmenAgentQuery";

describe("carmenAgentQueryKey", () => {
  it("names one shared cache slot per tenant for Carmen's agent row", () => {
    expect(carmenAgentQueryKey("tenant-1")).toEqual([
      "carmen-agent",
      "tenant-1",
    ]);
  });
});
