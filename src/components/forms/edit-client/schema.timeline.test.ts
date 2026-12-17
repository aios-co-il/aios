import { describe, expect, it } from "vitest";
import { buildClientFormSchema, clientFormSchema } from "./schema";

describe("clientFormSchema timeline dates", () => {
  const base = {
    name: "לקוח",
    agency_id: "ag1",
    status: "active" as const,
  };

  it("rejects non-ISO dates", () => {
    const result = clientFormSchema.safeParse({
      ...base,
      start_date: "01/02/2026",
    });
    expect(result.success).toBe(false);
  });

  it("rejects end_date before start_date", () => {
    const result = clientFormSchema.safeParse({
      ...base,
      start_date: "2026-03-01",
      end_date: "2026-02-01",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["end_date"]);
    }
  });

  it("allows name-only saves when stored timeline dates are out of range", () => {
    const schema = buildClientFormSchema({
      validateTimelineRange: false,
      validateTimelineFormat: false,
    });
    expect(
      schema.safeParse({
        ...base,
        name: "שם מעודכן",
        start_date: "2026-03-01",
        end_date: "2026-02-01",
      }).success,
    ).toBe(true);
  });

  it("still rejects an invalid range when a date field changed", () => {
    const schema = buildClientFormSchema({ validateTimelineRange: true });
    expect(
      schema.safeParse({
        ...base,
        start_date: "2026-03-01",
        end_date: "2026-02-01",
      }).success,
    ).toBe(false);
  });

  it("allows name-only saves when stored timeline dates exceed UI year bounds", () => {
    const schema = buildClientFormSchema({
      validateTimelineRange: false,
      validateTimelineFormat: false,
    });
    expect(
      schema.safeParse({
        ...base,
        name: "שם מעודכן",
        start_date: "10000-01-01",
        end_date: "10000-12-31",
      }).success,
    ).toBe(true);
  });

  it("accepts a valid range and clearing empty strings", () => {
    expect(
      clientFormSchema.safeParse({
        ...base,
        start_date: "2026-01-01",
        end_date: "2026-12-31",
      }).success,
    ).toBe(true);
    expect(
      clientFormSchema.safeParse({
        ...base,
        end_date: "",
      }).success,
    ).toBe(true);
  });
});
