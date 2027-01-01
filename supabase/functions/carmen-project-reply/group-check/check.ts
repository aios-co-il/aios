/**
 * Decides whether a project's answer to a WhatsApp group's work request (claude-group-mcp) may
 * reach the group. Everyone there reads it, and the project that did the work can also read its
 * owner's private memory, so an answer goes out only when nothing in it may be private. A failed
 * read or check keeps it from the group.
 */
import { groupMessages } from "../../_shared/project-routes/group-messages.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { ProjectRequest, ReplyBody } from "../request.ts";
import { type GroupAnswerJudge, judgeGroupAnswer } from "./judge.ts";
import { type PrivateDetail, privateDetail } from "./private-details.ts";

/** Why the group does not get an answer; null when it does. */
export type Withheld = PrivateDetail | "files" | "judged_private" | "unchecked";

/** Rows of one read; the database returns no more than this at once. */
const PAGE = 1000;

/** Null when the group may read the answer, or why not. Never throws. */
export async function withheldFromGroup(
  sb: DbClient,
  request: ProjectRequest,
  body: Pick<ReplyBody, "content" | "files">,
  judge: GroupAnswerJudge = judgeGroupAnswer,
): Promise<Withheld | null> {
  // What a file shows or says cannot be checked here.
  if (body.files.length > 0) {
    return "files";
  }
  try {
    const [groupText, clientNames, memory] = await Promise.all([
      groupTextOf(sb, request),
      clientNamesOf(sb, request.tenant_id),
      ownerMemory(sb, request),
    ]);
    const detail = privateDetail(body.content, groupText, clientNames, memory);
    if (detail) {
      return detail;
    }
    const allowed = await judge({
      answer: body.content,
      groupText,
      tenantId: request.tenant_id,
    });
    return allowed ? null : "judged_private";
  } catch (error) {
    console.error(
      `[carmen-project-reply] group check for ${request.id} failed:`,
      error instanceof Error ? error.message : String(error),
    );
    return "unchecked";
  }
}

/** What the group has seen: the request itself and its recent messages. */
async function groupTextOf(
  sb: DbClient,
  request: ProjectRequest,
): Promise<string> {
  const { data, error } = await sb
    .from("claude_group_requests")
    .select("tenant_id, group_chat_id, message")
    .eq("tenant_id", request.tenant_id)
    .eq("id", request.group_request_id ?? "")
    .single();
  if (error) {
    throw new Error(`group request: ${error.message}`);
  }
  if (data.group_chat_id !== request.reply_whatsapp?.chat_id) {
    throw new Error("the answer's chat is not the request's group");
  }
  const lines = await groupMessages(sb, data);
  return [
    ...lines.map((line) => `${line.from}: ${line.text}`),
    data.message,
  ].join("\n");
}

/** The names of all the org's clients. */
async function clientNamesOf(
  sb: DbClient,
  tenantId: string,
): Promise<Array<string>> {
  const names: Array<string> = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb
      .from("clients")
      .select("name")
      .eq("tenant_id", tenantId)
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) {
      throw new Error(`client names: ${error.message}`);
    }
    names.push(...data.flatMap((row) => row.name ?? []));
    if (data.length < PAGE) {
      return names;
    }
  }
}

/** The private memory of the project's owner, expired items too. */
async function ownerMemory(
  sb: DbClient,
  request: ProjectRequest,
): Promise<Array<string>> {
  if (!request.owner_user_id) {
    throw new Error("the project has no owner to compare with");
  }
  const { data, error } = await sb
    .from("carmen_shared_memory")
    .select("content")
    .eq("tenant_id", request.tenant_id)
    .eq("user_id", request.owner_user_id)
    .limit(PAGE);
  if (error) {
    throw new Error(`owner memory: ${error.message}`);
  }
  return data.map((row) => row.content);
}
