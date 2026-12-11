import { describe, expect, it } from "vitest";
import {
  domainsOverlap,
  normalizeDomain,
  pickPreferredDomain,
} from "./normalizeDomain";

describe("normalizeDomain", () => {
  it("strips protocol, www and path", () => {
    expect(normalizeDomain("https://www.Example.co.il/a/b")).toBe(
      "example.co.il",
    );
    expect(normalizeDomain(null)).toBe("");
  });
});

describe("domainsOverlap", () => {
  it("matches equal and nested domains", () => {
    expect(domainsOverlap("Shop.example.com", "example.com")).toBe(true);
    expect(domainsOverlap("example", "example.com")).toBe(true);
    expect(domainsOverlap("other.com", "example.com")).toBe(false);
  });
});

describe("pickPreferredDomain", () => {
  it("prefers the client's domain and falls back to the first", () => {
    expect(pickPreferredDomain(["a.com", "b.com"], "b.com")).toBe("b.com");
    expect(pickPreferredDomain(["a.com", "b.com"], "")).toBe("a.com");
    expect(pickPreferredDomain(["a.com"], "z.com")).toBe("a.com");
  });
});
