import { describe, expect, test } from "vitest";
import {
  authProblem,
  checkAuth,
  isAlertHour,
  notifyRouteSession,
} from "../src/claude-session/auth-check.ts";
import type { RunCommand } from "../src/claude-session/cli.ts";

/** 09:00 in Israel, the alert hour. */
const now = Date.parse("2026-12-11T07:00:00Z");
/** A claude.ai sign-in whose window ends on the given date. */
function signedIn(loginExpiresAt: string | null) {
  return { loggedIn: true, authMethod: "claude.ai", loginExpiresAt };
}

describe("authProblem", () => {
  test("a claude.ai sign-in far from its end needs nothing", () => {
    expect(
      authProblem({ status: signedIn("2026-12-25T00:00:00Z"), now }),
    ).toBeNull();
  });

  test("a sign-in ending within five days warns with the date, not urgent yet", () => {
    expect(
      authProblem({ status: signedIn("2026-12-15T23:06:14Z"), now }),
    ).toEqual({ message: expect.stringMatching(/2026-12-15/), urgent: false });
  });

  test("a sign-in ending within a day is urgent", () => {
    expect(
      authProblem({ status: signedIn("2026-12-12T06:00:00Z"), now })?.urgent,
    ).toBe(true);
  });

  test("a long-lived setup-token cannot send to cloud sessions, so it is reported", () => {
    expect(
      authProblem({
        status: {
          loggedIn: true,
          authMethod: "oauth_token",
          loginExpiresAt: null,
        },
        now,
      }),
    ).toEqual({ message: expect.stringMatching(/oauth_token/), urgent: true });
  });

  test("a worker that is not signed in, or whose CLI gave no status, is reported", () => {
    expect(authProblem({ status: { loggedIn: false }, now })?.message).toMatch(
      /לא מחובר/,
    );
    expect(authProblem({ status: null, now })?.urgent).toBe(true);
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

  test("alerts the owner through claude_notify_david when the sign-in ends soon", async () => {
    const { calls, run, db } = setup(
      JSON.stringify(signedIn("2026-12-15T23:06:14Z")),
    );
    await checkAuth({ db, run, target: "production", now: () => now });
    expect(calls).toHaveLength(1);
    expect(calls[0].name).toBe("claude_notify_david");
    expect(JSON.stringify(calls[0].args)).toMatch(/production.*2026-12-15/);
  });

  test("outside the alert hour it only logs, so no message reaches the owner at night", async () => {
    const { calls, run, db } = setup(JSON.stringify({ loggedIn: false }));
    const night = Date.parse("2026-12-11T22:00:00Z");
    await checkAuth({ db, run, target: "production", now: () => night });
    expect(calls).toEqual([]);
  });

  test("a sign-in near its end goes to the project, not the owner", async () => {
    const { calls, run, db } = setup(
      JSON.stringify(signedIn("2026-12-15T23:06:14Z")),
    );
    const told: Array<string> = [];
    await checkAuth({
      db,
      run,
      target: "production",
      now: () => now,
      notifyProject: async (message) => {
        told.push(message);
      },
    });
    expect(told).toEqual([expect.stringMatching(/production.*2026-12-15/s)]);
    expect(calls).toEqual([]);
  });

  test("the owner is alerted when the project cannot be told", async () => {
    const { calls, run, db } = setup(
      JSON.stringify(signedIn("2026-12-15T23:06:14Z")),
    );
    await checkAuth({
      db,
      run,
      target: "production",
      now: () => now,
      notifyProject: async () => {
        throw new Error("not sent");
      },
    });
    expect(calls.map((call) => call.name)).toEqual(["claude_notify_david"]);
  });

  test("an urgent problem goes to the owner even when a project is set", async () => {
    const { calls, run, db } = setup(JSON.stringify({ loggedIn: false }));
    const told: Array<string> = [];
    await checkAuth({
      db,
      run,
      target: "production",
      now: () => now,
      notifyProject: async (message) => {
        told.push(message);
      },
    });
    expect(told).toEqual([]);
    expect(calls.map((call) => call.name)).toEqual(["claude_notify_david"]);
  });

  test("sends nothing while the sign-in is fine", async () => {
    const { calls, run, db } = setup(
      JSON.stringify(signedIn("2026-12-25T00:00:00Z")),
    );
    await checkAuth({ db, run, target: "production", now: () => now });
    expect(calls).toEqual([]);
  });
});

describe("isAlertHour", () => {
  test("is true only at 09:00 Israel time", () => {
    expect(isAlertHour(Date.parse("2026-12-11T07:30:00Z"))).toBe(true);
    expect(isAlertHour(Date.parse("2026-12-11T08:00:00Z"))).toBe(false);
    expect(isAlertHour(Date.parse("2026-12-11T22:00:00Z"))).toBe(false);
  });
});

describe("notifyRouteSession", () => {
  test("sends the alert to the route's session", async () => {
    const sent: Array<{ sessionId: string; prompt: string }> = [];
    await notifyRouteSession({
      db: { select: async () => [{ cloud_session_id: "session_abc" }] },
      routeId: "route-1",
      message: "alert",
      send: async (args) => {
        sent.push(args);
      },
    });
    expect(sent).toEqual([
      { sessionId: "session_abc", prompt: expect.stringMatching(/^alert/) },
    ]);
  });

  test("rejects when the route has no session, so the owner is alerted", async () => {
    await expect(
      notifyRouteSession({
        db: { select: async () => [] },
        routeId: "route-1",
        message: "alert",
        send: async () => {},
      }),
    ).rejects.toThrow(/no session/);
  });
});
