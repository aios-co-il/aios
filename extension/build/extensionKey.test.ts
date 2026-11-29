import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { authRedirectUrl, EXTENSION_PUBLIC_KEYS } from "./extensionKey.ts";
import { SUPABASE_REMOTE } from "./supabaseRemote.ts";

const config = readFileSync(
  resolve(__dirname, "../../supabase/config.toml"),
  "utf8",
);

/**
 * The addresses in one table's Auth redirect list of supabase/config.toml. Read as text:
 * the site's vitest has no TOML parser, and this list is a plain array of quoted strings.
 */
function redirectList(table: string): Array<string> {
  const start = config.indexOf(`\n[${table}]\n`);
  const end = config.indexOf("\n[", start + 1);
  const section = config.slice(start, end === -1 ? undefined : end);
  // The list closes on a line of its own: a comment inside it may hold a "]".
  const list = /additional_redirect_urls = \[\n([\s\S]*?)\n\]/.exec(section);

  if (start === -1 || !list) {
    return [];
  }
  return [...list[1].matchAll(/^\s*"([^"]+)"/gm)].map((match) => match[1]);
}

describe("authRedirectUrl", () => {
  it("is the build's chromiumapp.org address under the sign-in path", () => {
    expect(authRedirectUrl("production")).toBe(
      "https://mcbbbameikghbbjfjgofafahfilhnhpb.chromiumapp.org/auth",
    );
    expect(authRedirectUrl("staging")).toBe(
      "https://cenboedhooldhjnjeaeifdakocglmbba.chromiumapp.org/auth",
    );
  });

  for (const name of Object.keys(EXTENSION_PUBLIC_KEYS) as Array<
    keyof typeof EXTENSION_PUBLIC_KEYS
  >) {
    it(`is allowed by the ${name} project's Auth redirect list`, () => {
      expect(redirectList(`remotes.${SUPABASE_REMOTE[name]}.auth`)).toContain(
        authRedirectUrl(name),
      );
    });
  }

  it("is in the base list too, which the develop remote repeats", () => {
    expect(redirectList("auth")).toContain(authRedirectUrl("staging"));
  });
});
