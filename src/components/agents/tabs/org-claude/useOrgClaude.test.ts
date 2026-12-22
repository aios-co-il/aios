import { describe, expect, it } from "vitest";
import { parsePhones } from "./useOrgClaude";

describe("parsePhones", () => {
  it("keeps digits of each phone, one per line or comma", () => {
    expect(parsePhones("+972-50-123-4567\n050 765 4321, x")).toEqual([
      "972501234567",
      "0507654321",
    ]);
  });

  it("drops entries too short to be a phone", () => {
    expect(parsePhones("123\n\n")).toEqual([]);
  });
});
