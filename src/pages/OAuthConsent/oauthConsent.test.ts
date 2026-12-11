import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { isClaudeRedirect } from "./oauthConsent";

describe("isClaudeRedirect", () => {
  it("approves https Claude hosts", () => {
    expect(isClaudeRedirect("https://claude.ai/api/mcp/auth_callback")).toBe(
      true,
    );
    expect(isClaudeRedirect("https://claude.com/api/mcp/auth_callback")).toBe(
      true,
    );
  });

  it("refuses other hosts, look-alikes and plain http", () => {
    expect(isClaudeRedirect("https://evil.example/claude.ai")).toBe(false);
    expect(isClaudeRedirect("https://claude.ai.evil.example/cb")).toBe(false);
    expect(isClaudeRedirect("https://notclaude.ai/cb")).toBe(false);
    expect(isClaudeRedirect("http://claude.ai/cb")).toBe(false);
    expect(isClaudeRedirect("not a url")).toBe(false);
  });
});
