import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";

import { authSessionKey, clearAuthSessions } from "./authSessionStorage";

describe("authSessionStorage", () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("names the key supabase-js itself uses", () => {
    for (const url of ["https://api.aios.co.il", "https://ref.supabase.co"]) {
      const { auth } = createClient(url, "key");

      expect(authSessionKey(url)).toBe(Reflect.get(auth, "storageKey"));
    }
  });

  it("removes sessions of earlier addresses and keeps the current one", () => {
    localStorage.setItem("sb-old-auth-token", "old");
    localStorage.setItem("sb-api-auth-token", "current");
    localStorage.setItem("sb-api-auth-token-code-verifier", "verifier");
    localStorage.setItem("theme", "dark");

    clearAuthSessions("sb-api-auth-token");

    expect(localStorage.getItem("sb-old-auth-token")).toBeNull();
    expect(localStorage.getItem("sb-api-auth-token")).toBe("current");
    expect(localStorage.getItem("sb-api-auth-token-code-verifier")).toBe(
      "verifier",
    );
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("runs when the app starts", () => {
    const main = readFileSync(join(process.cwd(), "src/main.tsx"), "utf8");

    expect(main).toContain(
      "clearAuthSessions(authSessionKey(import.meta.env.VITE_SUPABASE_URL));",
    );
  });

  it("logs and carries on when storage is blocked", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const blocked = new Proxy({} as Storage, {
      ownKeys: () => {
        throw new Error("SecurityError");
      },
    });

    expect(() => clearAuthSessions(undefined, blocked)).not.toThrow();
    expect(warn).toHaveBeenCalled();
  });
});
