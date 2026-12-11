/**
 * Public meeting summary share page (aios#1769). The link's token is the only
 * credential: it reads one recording's summaries and tasks, and lets the
 * holder add a task or mark one done. Nothing here sends a message.
 */
import { corsHeaders } from "../_shared/cors.ts";
import type {
  SharedMeetingSummary,
  SharedMeetingTask,
  SharedTaskAction,
} from "../_shared/meeting-summary/share-types.ts";
import { isShareToken, parseTaskAction } from "./input.ts";

/** The share row a token opens. */
export interface ShareTarget {
  tenantId: string;
  recordingId: string;
}

/** Most tasks one meeting may hold, so an open link cannot be flooded. */
export const MAX_TASKS_PER_MEETING = 200;

/** Where the page reads and writes; the tests pass a fake. */
export interface ShareSource {
  findShare(token: string): Promise<ShareTarget | null>;
  summary(share: ShareTarget): Promise<Omit<SharedMeetingSummary, "tasks">>;
  tasks(share: ShareTarget): Promise<Array<SharedMeetingTask>>;
  addTask(
    share: ShareTarget,
    task: Extract<SharedTaskAction, { action: "add_task" }>,
  ): Promise<void>;
  setDone(share: ShareTarget, taskId: string, done: boolean): Promise<boolean>;
}

const HEADERS = {
  ...corsHeaders,
  "Content-Type": "application/json",
  "Cache-Control": "private, no-store",
};

function reply(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: HEADERS });
}

/** GET ?token= answers the summary; POST { token, action, … } changes a task and answers the tasks. */
export async function handleSharedSummary(
  request: Request,
  source: ShareSource,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { headers: HEADERS });
  }
  if (request.method !== "GET" && request.method !== "POST") {
    return reply(405, { error: "method_not_allowed" });
  }

  const body =
    request.method === "POST" ? await request.json().catch(() => null) : null;
  const token =
    request.method === "GET"
      ? new URL(request.url).searchParams.get("token")
      : (body as { token?: unknown } | null)?.token;
  if (!isShareToken(token)) {
    return reply(404, { error: "link_not_found" });
  }

  try {
    const share = await source.findShare(token);
    if (!share) {
      return reply(404, { error: "link_not_found" });
    }

    if (request.method === "GET") {
      const [summary, tasks] = await Promise.all([
        source.summary(share),
        source.tasks(share),
      ]);
      return reply(200, { ...summary, tasks } satisfies SharedMeetingSummary);
    }

    const action = parseTaskAction(body);
    if (!action) {
      console.warn(
        "public-meeting-summary: refused body",
        JSON.stringify(body),
      );
      return reply(400, { error: "invalid_request" });
    }
    return await applyAction(source, share, action);
  } catch (error) {
    console.error("public-meeting-summary failed:", error);
    return reply(500, { error: "unavailable" });
  }
}

async function applyAction(
  source: ShareSource,
  share: ShareTarget,
  action: SharedTaskAction,
): Promise<Response> {
  if (action.action === "add_task") {
    const existing = await source.tasks(share);
    if (existing.length >= MAX_TASKS_PER_MEETING) {
      return reply(409, { error: "too_many_tasks" });
    }
    await source.addTask(share, action);
  } else if (!(await source.setDone(share, action.task_id, action.done))) {
    return reply(404, { error: "task_not_found" });
  }

  return reply(200, { tasks: await source.tasks(share) });
}
