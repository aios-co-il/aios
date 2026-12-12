import { describe, expect, test } from "vitest";

import {
  baselineKey,
  compareToBaseline,
  countDirectCalls,
} from "./check-direct-get-user.ts";

describe("check-direct-get-user", () => {
  test("counts direct auth.getUser calls only", () => {
    expect(
      countDirectCalls(
        "await sb.auth.getUser(token);\nawait client.auth.getUser ();\nauth.admin.getUserById(id);",
      ),
    ).toBe(2);
    expect(countDirectCalls("requireAuth(req)")).toBe(0);
  });

  test("keys a function by its folder and a shared file by its path", () => {
    expect(baselineKey("supabase/functions/serpapi-auth/index.ts")).toBe(
      "supabase/functions/serpapi-auth",
    );
    expect(baselineKey("supabase/functions/serpapi-auth/caller/user.ts")).toBe(
      "supabase/functions/serpapi-auth",
    );
    expect(baselineKey("supabase/functions/_shared/seo/x.ts")).toBe(
      "supabase/functions/_shared/seo/x.ts",
    );
  });

  test("a new file or a higher count breaks the rule; a lower count is stale", () => {
    expect(
      compareToBaseline({ "a.ts": 1, "b.ts": 2 }, { "b.ts": 2 }).over,
    ).toEqual(["a.ts: 1 direct getUser() (baseline 0)"]);
    expect(compareToBaseline({ "b.ts": 3 }, { "b.ts": 2 }).over).toHaveLength(
      1,
    );
    expect(compareToBaseline({ "b.ts": 1 }, { "b.ts": 2 })).toEqual({
      over: [],
      stale: ["b.ts"],
    });
    expect(compareToBaseline({ "b.ts": 2 }, { "b.ts": 2 })).toEqual({
      over: [],
      stale: [],
    });
  });
});
