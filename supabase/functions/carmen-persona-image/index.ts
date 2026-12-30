/**
 * carmen-persona-image: pictures for a character made from a description
 * (`draft`), then its role skins in the same style (`skins`). See handler.ts.
 */

import { corsHeaders, json } from "../_shared/http/cors-json.ts";
import { resolveOpenAIKey } from "../_shared/ai.ts";
import { requireAuth } from "../_shared/security.ts";
import { serviceClient, userClient } from "../_shared/supabase-clients.ts";
import { viaOpenAi } from "../_shared/workshop/image-openai.ts";
import { handlePersonaImage } from "./handler.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }
  try {
    // A signed-in user only: not the service role, not an OAuth client token.
    const caller = await requireAuth(req);
    if (caller?.kind !== "user" || !caller.userId) {
      return json({ error: "Unauthorized" }, 401);
    }
    const asCaller = userClient(req.headers.get("Authorization") ?? "");
    const key = await resolveOpenAIKey();
    if (!key) {
      return json({ error: "מנוע יצירת התמונות אינו מוגדר" }, 503);
    }
    const input: unknown = await req.json().catch((error: unknown) => {
      console.warn("[carmen-persona-image] body is not JSON", error);
      return null;
    });
    if (!input || typeof input !== "object") {
      return json({ error: "Invalid request" }, 400);
    }
    const reply = await handlePersonaImage(input as Record<string, unknown>, {
      db: serviceClient(),
      asCaller,
      userId: caller.userId,
      makeImage: async (prompt, reference) =>
        (
          await viaOpenAi(
            key,
            prompt,
            "1:1",
            fetch,
            reference ? [{ bytes: reference, mime: "image/png" }] : [],
            "transparent",
          )
        ).bytes,
      background: (task) => {
        if (typeof EdgeRuntime !== "undefined") {
          EdgeRuntime.waitUntil(task);
        }
      },
    });
    return json(reply.body, reply.status);
  } catch (error) {
    console.error(
      "[carmen-persona-image]",
      error instanceof Error ? error.message : error,
    );
    return json({ error: "לא ניתן ליצור את התמונה" }, 500);
  }
});
