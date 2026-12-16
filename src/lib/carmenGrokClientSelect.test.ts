import { describe, expect, it } from "vitest";
import {
  CARMEN_PROJECT_ROUTES_AUTHENTICATED_SELECT,
  CARMEN_USER_CHOICES_AUTHENTICATED_SELECT,
  FORBIDDEN_GROK_CLIENT_COLUMNS,
} from "./carmenGrokClientSelect";

describe("carmenGrokClientSelect", () => {
  it("never exposes Vault secret ids in project-route selects", () => {
    for (const col of FORBIDDEN_GROK_CLIENT_COLUMNS) {
      expect(CARMEN_PROJECT_ROUTES_AUTHENTICATED_SELECT).not.toContain(col);
      expect(CARMEN_USER_CHOICES_AUTHENTICATED_SELECT).not.toContain(col);
    }
    expect(CARMEN_PROJECT_ROUTES_AUTHENTICATED_SELECT).not.toBe("*");
  });

  it("includes fields the Claude projects card needs", () => {
    const cols = CARMEN_PROJECT_ROUTES_AUTHENTICATED_SELECT.split(", ").map(
      (c) => c.trim(),
    );
    expect(cols).toContain("trigger_word");
    expect(cols).toContain("engine");
    expect(cols).toContain("purpose");
    expect(cols).toContain("grok_webhook_url");
  });
});
