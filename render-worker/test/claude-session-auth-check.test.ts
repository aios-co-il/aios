import { describe, expect, test } from "vitest";
import { authProblem, checkAuth } from "../src/claude-session/auth-check.ts";
import type { RunCommand } from "../src/claude-session/cli.ts";

const now = Date.parse("2026-12-11T10:00:00Z");
const signedIn = { loggedIn: true, loginExpiresAt: null };

describe("authProblem", () => {
  test("a long-lived token far from its end date needs nothing", () => {
    expect(
      authProblem({ status: signedIn, tokenExpiresAt: "2027-12-11", now }),
    ).toBeNull();
  });

  test("a token within two weeks of its end date warns with the date", () => {
    expect(
      authProblem({ status: signedIn, tokenExpiresAt: "2026-12-20", now }),
    ).toMatch(/2026-12-20/);
  });

  test("a regular sign-in ending soon warns, even without a token date", () => {
    expect(
      authProblem({
        status: { loggedIn: true, loginExpiresAt: "2026-12-12T09:00:00Z" },
        tokenExpiresAt: undefined,
        now,
      }),
    ).toMatch(/2026-12-12/);
  });

  test("a worker that is not signed in, or whose CLI gave no status, is reported", () => {
    expect(
      authProblem({ status: { loggedIn: false }, tokenExpiresAt: "", now }),
    ).toMatch(/לא מחובר/);
    expect(authProblem({ status: null, tokenExpiresAt: "", now })).toMatch(
      /לא מחובר/,
    );
  });

  test("a sign-in with no known end date needs nothing", () => {
    expect(
      authProblem({ status: signedIn, tokenExpiresAt: undefined, now }),
    ).toBeNull();
  });
});

describe("checkAuth", () => {
  function setup(stdout: string) {
    const calls: Array<{ name: string; args?: object }> = [];
    async function run(): ReturnType<RunCommand> {
      return { stdout, stderr: "", failure: null };
    }
    const db = {
      rpc: async (name: string, args?: object) => {
        calls.push({ name, args });
        return [];
      },
    };
    return { calls, run, db };
  }

  test("alerts the owner through claude_notify_david when the token ends soon", async () => {
    const { calls, run, db } = setup(JSON.stringify(signedIn));
    await checkAuth({
      db,
      run,
      target: "production",
      tokenExpiresAt: "2026-12-15",
      now: () => now,
    });
    expect(calls).toHaveLength(1);
    expect(calls[0].name).toBe("claude_notify_david");
    expect(JSON.stringify(calls[0].args)).toMatch(/production.*2026-12-15/);
  });

  test("sends nothing while the sign-in is fine", async () => {
    const { calls, run, db } = setup(JSON.stringify(signedIn));
    await checkAuth({
      db,
      run,
      target: "production",
      tokenExpiresAt: "2027-12-11",
      now: () => now,
    });
    expect(calls).toEqual([]);
  });
});
