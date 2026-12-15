import { describe, expect, it } from "vitest";
import { sendActionProblem, signingEmailFor } from "./sendActionChecks";

const base = {
  action: "copy" as const,
  name: "Dana",
  email: "",
  phone: "050",
  canEmail: false,
  canWhatsApp: true,
};

describe("sendActionProblem", () => {
  it("needs a name and one way to reach the signer", () => {
    expect(sendActionProblem({ ...base, name: " " })).toBe("הזן שם חותם");
    expect(sendActionProblem({ ...base, phone: "" })).toBe(
      "הזן אימייל או טלפון",
    );
    expect(sendActionProblem(base)).toBeNull();
  });

  it("checks the channel the action uses", () => {
    expect(sendActionProblem({ ...base, action: "email" })).toBe(
      "הזן אימייל לשליחה",
    );
    expect(
      sendActionProblem({ ...base, action: "whatsapp", canWhatsApp: false }),
    ).toBe("הזן טלפון לוואטסאפ");
  });
});

describe("signingEmailFor", () => {
  it("prefers the typed email, then the existing one, then a placeholder", () => {
    expect(signingEmailFor("ab-cd", " a@b.co ", "x@y.co")).toBe("a@b.co");
    expect(signingEmailFor("ab-cd", "", "x@y.co")).toBe("x@y.co");
    expect(signingEmailFor("1234-5678-9012-3456", "", undefined)).toBe(
      "123456789012@sign.aios.local",
    );
  });
});
