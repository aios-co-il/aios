import { assertEquals } from "jsr:@std/assert@1";
import { corsHeaders } from "../cors.ts";
import { json } from "./cors-json.ts";

Deno.test(
  "default JSON responses retain the existing CORS contract",
  async () => {
    const response = json({ error: "refused" }, 403);

    assertEquals(response.status, 403);
    assertEquals(response.headers.get("Content-Type"), "application/json");
    assertEquals(response.headers.get("Access-Control-Allow-Methods"), null);
    assertEquals(await response.json(), { error: "refused" });
  },
);

Deno.test(
  "custom JSON responses retain Parliament's existing allowed methods",
  async () => {
    const response = json({ error: "refused" }, 403, corsHeaders);

    assertEquals(response.status, 403);
    assertEquals(
      response.headers.get("Access-Control-Allow-Methods"),
      "GET, POST, OPTIONS",
    );
    assertEquals(response.headers.get("Content-Type"), "application/json");
    assertEquals(await response.json(), { error: "refused" });
  },
);
