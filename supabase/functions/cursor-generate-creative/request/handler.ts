import { corsHeaders } from "../../_shared/cors.ts";
import { requireAuth } from "../../_shared/security.ts";
import { cancelJob } from "../actions/cancel.ts";
import { completeJob } from "../actions/complete.ts";
import { dispatchJob } from "../actions/dispatch.ts";
import { learnLesson } from "../actions/learn.ts";
import { replaceVariation } from "../actions/replace-variation.ts";
import { statusOrEnsure } from "../actions/status.ts";
import { json } from "../http.ts";
import { type CreativeRequest, readRequest } from "./read.ts";

/** Entry for cursor-generate-creative: parse, route by action, report failures as 500. */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const request = await readRequest(req);
  if (request instanceof Response) {
    return request;
  }

  try {
    return await routeAction(request);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[cursor-generate-creative]", message);
    return json({ error: message }, 500);
  }
}

/** Actions before the auth check authorise themselves (user JWT or a job token / nonce). */
async function routeAction(request: CreativeRequest): Promise<Response> {
  const { action } = request;
  if (action === "status" || action === "ensure") {
    return await statusOrEnsure(request);
  }
  if (action === "learn") {
    return await learnLesson(request);
  }
  if (action === "replace_variation") {
    return await replaceVariation(request);
  }
  if (action === "complete") {
    return await completeJob(request);
  }

  const auth = await requireAuth(request.req);
  if (!auth) {
    return json({ error: "unauthorized" }, 401);
  }
  if (action === "cancel") {
    return await cancelJob(request);
  }
  return await dispatchJob(request);
}
