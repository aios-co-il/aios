import type { CreativeJobMeta } from "../../_shared/creative/payloadMeta.ts";
import { createCreativeAgent } from "../cursor/create-agent.ts";
import { followUp } from "../cursor/follow-up.ts";
import {
  CREATIVE_DIRECT_NAME,
  CREATIVE_DIRECT_OPEN_MARKER,
  CREATIVE_MARKER,
} from "../creative-direct/identity.ts";
import {
  loadTasteLessons,
  rememberCreativeLesson,
} from "../creative-direct/lessons.ts";
import { buildOpenPrompt } from "../creative-direct/open-prompt.ts";
import { getCreativeSticky } from "../creative-direct/sticky.ts";
import { sb } from "../db.ts";
import { json } from "../http.ts";
import type { CreativeRequest } from "../request/read.ts";
import { patchPayload } from "../variations/payload.ts";
import { buildJobCallback, recordRunningJob } from "./dispatch-job.ts";

/** Send one image job to the tenant's Creative Direct chat, opening the chat when none is live. */
export async function dispatchJob({
  body,
  tenantId,
  itemId,
}: CreativeRequest): Promise<Response> {
  const apiKey = Deno.env.get("CURSOR_API_KEY") || "";
  if (!apiKey) {
    return json({ error: "CURSOR_API_KEY is not configured" }, 500);
  }

  const prompt = String(body.prompt ?? "").trim();
  if (!prompt) {
    return json({ error: "prompt is required" }, 400);
  }
  const variation = (
    body.variation && typeof body.variation === "object" ? body.variation : {}
  ) as Record<string, unknown>;
  const variationId = String(variation.id || crypto.randomUUID());
  const jobId = crypto.randomUUID();
  const jobToken = crypto.randomUUID().replaceAll("-", "");
  const jobMeta = (
    body.job_meta && typeof body.job_meta === "object" ? body.job_meta : {}
  ) as CreativeJobMeta;
  await recordRunningJob({
    itemId,
    tenantId,
    jobId,
    jobToken,
    variationId,
    variation,
    jobMeta,
  });

  const lesson = String(body.lesson ?? "").trim();
  if (lesson) {
    await rememberCreativeLesson(tenantId, itemId, lesson);
  }

  const callback = buildJobCallback({
    itemId,
    tenantId,
    jobId,
    jobToken,
    variationId,
    variation,
    jobMeta,
  });

  const taste = await loadTasteLessons(tenantId);
  const sticky = await getCreativeSticky(tenantId);
  let reused = false;
  const jobPrompt = [
    "JOB only. Follow standing skill (.cursor/skills/creative-direct and ai_skills.creative_direct). Do not ask to be re-briefed.",
    taste && `TASTE MEMORY:\n${taste}`,
    prompt,
    "--- WRITE BACK ---",
    callback,
  ]
    .filter(Boolean)
    .join("\n\n");
  let fired = sticky ? await followUp(apiKey, sticky.id, jobPrompt) : null;
  if (fired) {
    reused = true;
  }
  if (!fired) {
    const first = `${await buildOpenPrompt(tenantId)}\n\nThis message also contains the first job.\n\n${jobPrompt}`;
    fired = await createCreativeAgent(apiKey, first, CREATIVE_DIRECT_NAME);
  }
  const label = String(variation.copy_label || variation.name || itemId).slice(
    0,
    180,
  );

  await sb()
    .from("cursor_dispatches")
    .insert({
      tenant_id: tenantId,
      tool: "ask_cursor",
      request_text: reused
        ? `${CREATIVE_MARKER} ${label}`
        : `${CREATIVE_DIRECT_OPEN_MARKER} · ${label}`,
      context: `item_id=${itemId} job_id=${jobId} variation_id=${variationId}`,
      session_url: fired.url,
      cursor_agent_id: fired.id,
      status: "dispatched",
    });

  await patchPayload(itemId, tenantId, (current) => ({
    ...current,
    creative_jobs: (Array.isArray(current.creative_jobs)
      ? (current.creative_jobs as Array<Record<string, unknown>>)
      : []
    ).map((row) =>
      String(row.id) === jobId
        ? { ...row, agent_url: fired.url, cursor_agent_id: fired.id }
        : row,
    ),
  }));

  return json({
    ok: true,
    job_id: jobId,
    agent_url: fired.url,
    cursor_agent_id: fired.id,
    variation_id: variationId,
  });
}
