import { requireAuth } from "../../_shared/security.ts";
import { rememberCreativeLesson } from "../creative-direct/lessons.ts";
import { json } from "../http.ts";
import type { CreativeRequest } from "../request/read.ts";

/** Save a taste lesson from a rejected creative into the tenant's Creative Direct skin. */
export async function learnLesson({
  req,
  body,
  tenantId,
  itemId,
}: CreativeRequest): Promise<Response> {
  const auth = await requireAuth(req);
  if (!auth) {
    return json({ error: "unauthorized" }, 401);
  }
  const lesson = String(body.lesson ?? "").trim();
  if (!lesson) {
    return json({ error: "lesson is required" }, 400);
  }
  await rememberCreativeLesson(tenantId, itemId || "none", lesson);
  return json({ ok: true });
}
