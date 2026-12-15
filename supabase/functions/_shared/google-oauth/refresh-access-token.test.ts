import { assertEquals } from "jsr:@std/assert@1";
import { refreshGoogleAccessToken } from "./refresh-access-token.ts";

const client = { clientId: "id", clientSecret: "secret" };

Deno.test("posts the refresh grant and returns Google's answer", async () => {
  let seen: { url: string; body: string } | null = null;
  const fetchFn = (async (url: string, init: RequestInit) => {
    seen = { url, body: String(init.body) };
    return new Response(
      JSON.stringify({ access_token: "new", expires_in: 3599 }),
    );
  }) as unknown as typeof fetch;

  const result = await refreshGoogleAccessToken(client, "rt", { fetchFn });

  assertEquals(result, {
    ok: true,
    status: 200,
    data: { access_token: "new", expires_in: 3599 },
  });
  assertEquals(seen!.url, "https://oauth2.googleapis.com/token");
  const body = new URLSearchParams(seen!.body);
  assertEquals(body.get("grant_type"), "refresh_token");
  assertEquals(body.get("refresh_token"), "rt");
  assertEquals(body.get("client_id"), "id");
  assertEquals(body.get("client_secret"), "secret");
});

Deno.test("a refusal or non-JSON body has no access token", async () => {
  const refused = (async () =>
    new Response(JSON.stringify({ error: "invalid_grant" }), {
      status: 400,
    })) as unknown as typeof fetch;
  assertEquals(
    await refreshGoogleAccessToken(client, "rt", { fetchFn: refused }),
    { ok: false, status: 400, data: { error: "invalid_grant" } },
  );

  const html = (async () =>
    new Response("<html>bad gateway</html>", {
      status: 502,
    })) as unknown as typeof fetch;
  assertEquals(
    await refreshGoogleAccessToken(client, "rt", { fetchFn: html }),
    { ok: false, status: 502, data: {} },
  );
});
