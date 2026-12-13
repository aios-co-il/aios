import { assertEquals } from "jsr:@std/assert@1";
import {
  isOAuthClientBearer,
  isOAuthClientToken,
} from "./oauth-client-token.ts";

function jwt(claims: Record<string, unknown>): string {
  const payload = btoa(JSON.stringify(claims))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `h.${payload}.s`;
}

Deno.test("a token with client_id is an OAuth client token", () => {
  assertEquals(isOAuthClientToken(jwt({ sub: "u", client_id: "c-1" })), true);
  assertEquals(
    isOAuthClientBearer(`Bearer ${jwt({ client_id: "c-1" })}`),
    true,
  );
  assertEquals(
    isOAuthClientBearer(`bearer  ${jwt({ client_id: "c-1" })}`),
    true,
  );
});

Deno.test("app sessions, keys and junk are not", () => {
  assertEquals(
    isOAuthClientToken(jwt({ sub: "u", role: "authenticated" })),
    false,
  );
  assertEquals(isOAuthClientToken(jwt({ client_id: "" })), false);
  assertEquals(isOAuthClientToken(jwt({ client_id: 7 })), false);
  assertEquals(isOAuthClientToken("aiosc_abc"), false);
  assertEquals(isOAuthClientToken("h.%%%.s"), false);
  assertEquals(isOAuthClientToken(null), false);
  assertEquals(isOAuthClientBearer(null), false);
  assertEquals(isOAuthClientBearer(jwt({ client_id: "c-1" })), false);
});
