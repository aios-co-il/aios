import { describe, expect, test } from "vitest";

import {
  fieldInputMode,
  fieldValueError,
  sanitizeFieldInput,
} from "./signatureFieldValidation.ts";

describe("fieldValueError", () => {
  test("ID and number fields accept digits only", () => {
    expect(fieldValueError("id_number", "51abc")).not.toBeNull();
    expect(fieldValueError("id_number", "1234")).not.toBeNull();
    expect(fieldValueError("id_number", "515123456")).toBeNull();
    expect(fieldValueError("number", "12-3")).not.toBeNull();
    expect(fieldValueError("number", "0012345")).toBeNull();
  });

  test("email needs an address with @ and a domain", () => {
    expect(fieldValueError("email", "ABC")).not.toBeNull();
    expect(fieldValueError("email", "a@b")).not.toBeNull();
    expect(fieldValueError("email", "info@pdpsagot.co.il")).toBeNull();
  });

  test("phone accepts local and international numbers with separators", () => {
    expect(fieldValueError("phone", "abc")).not.toBeNull();
    expect(fieldValueError("phone", "1234")).not.toBeNull();
    expect(fieldValueError("phone", "04-871 1626")).toBeNull();
    expect(fieldValueError("phone", "+972 54-123-4567")).toBeNull();
  });

  test("names reject digits, other text fields accept anything", () => {
    expect(fieldValueError("full_name", "דוד 2")).not.toBeNull();
    expect(fieldValueError("full_name", "דוד כהן")).toBeNull();
    expect(fieldValueError("company_name", 'חברה 2000 בע"מ')).toBeNull();
    expect(fieldValueError("text", "ABC")).toBeNull();
  });

  test("trims spaces only, as the server does", () => {
    expect(fieldValueError("id_number", " 515123456 ")).toBeNull();
    expect(fieldValueError("id_number", "515123456\t")).not.toBeNull();
  });

  test("empty values are left to the required check", () => {
    expect(fieldValueError("email", "  ")).toBeNull();
    expect(fieldValueError("id_number", undefined)).toBeNull();
  });
});

describe("sanitizeFieldInput", () => {
  test("drops characters the type can never hold", () => {
    expect(sanitizeFieldInput("id_number", "51-12a3")).toBe("51123");
    expect(sanitizeFieldInput("phone", "054-12x3")).toBe("054-123");
    expect(sanitizeFieldInput("email", "a @b.co")).toBe("a@b.co");
    expect(sanitizeFieldInput("first_name", "דוד1")).toBe("דוד");
    expect(sanitizeFieldInput("address", "הרצל 1")).toBe("הרצל 1");
  });
});

describe("fieldInputMode", () => {
  test("numeric, phone and email fields type left to right", () => {
    expect(fieldInputMode("number")).toStrictEqual({
      inputMode: "numeric",
      dir: "ltr",
    });
    expect(fieldInputMode("email").dir).toBe("ltr");
    expect(fieldInputMode("address")).toStrictEqual({ dir: "rtl" });
  });
});
