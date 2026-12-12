import { describe, expect, it } from "vitest";
import {
  agencyFormSchema,
  agencyFormValues,
  agencyRowFromForm,
} from "./agencyForm";

describe("agency form", () => {
  it("fills empty values for a new agency and the row's values for an edit", () => {
    expect(agencyFormValues()).toEqual({
      name: "",
      contact_name: "",
      phone: "",
      email: "",
      folder_link: "",
      start_date: "",
      notes: "",
    });
    expect(
      agencyFormValues({ name: "Acme", phone: null, email: "a@b.co" }),
    ).toMatchObject({ name: "Acme", phone: "", email: "a@b.co" });
  });

  it("saves empty optional fields as null", () => {
    expect(agencyRowFromForm(agencyFormValues({ name: "Acme" }))).toEqual({
      name: "Acme",
      contact_name: null,
      phone: null,
      email: null,
      folder_link: null,
      start_date: null,
      notes: null,
    });
  });

  it("requires a name and a valid email and link", () => {
    expect(agencyFormSchema.safeParse(agencyFormValues()).success).toBe(false);
    expect(
      agencyFormSchema.safeParse({
        ...agencyFormValues({ name: "Acme" }),
        email: "nope",
      }).success,
    ).toBe(false);
    expect(
      agencyFormSchema.safeParse(agencyFormValues({ name: "Acme" })).success,
    ).toBe(true);
  });
});
