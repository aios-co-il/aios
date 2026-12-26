import { describe, expect, it } from "vitest";
import { pickableRoutes, withProjectTrigger } from "./chatProjectPick";

const route = {
  id: "r1",
  trigger_word: "CTO",
  label: "CTO",
  active: true,
  purpose: "chat",
};

describe("withProjectTrigger", () => {
  it("puts the word before the message", () => {
    expect(withProjectTrigger("מה המצב?", "CTO")).toBe("CTO מה המצב?");
  });
  it("leaves a message with no pick as it is", () => {
    expect(withProjectTrigger("מה המצב?", null)).toBe("מה המצב?");
  });
  it("does not repeat a word the message opens with", () => {
    expect(withProjectTrigger("cto מה המצב?", "CTO")).toBe("cto מה המצב?");
  });
});

describe("pickableRoutes", () => {
  it("keeps active chat routes with a word", () => {
    const routes = [
      route,
      { ...route, id: "r2", active: false },
      { ...route, id: "r3", purpose: "meeting_summary" },
      { ...route, id: "r4", trigger_word: "" },
    ];
    expect(pickableRoutes(routes).map((r) => r.id)).toEqual(["r1"]);
  });
  it("is empty with no routes", () => {
    expect(pickableRoutes(undefined)).toEqual([]);
  });
});
