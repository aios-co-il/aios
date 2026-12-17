import { cursorFetch, parseCursorError } from "../cursor/client.ts";
import {
  extractRunsList,
  firstString,
  isRecord,
  nestedString,
  parseJson,
  pickLatestRun,
  type RawCursorRecord,
} from "./cursor-status-parse.ts";

/** Normalized Cursor Cloud Agent status combined with its latest run. */
export type CursorAgentStatus = {
  status: string;
  runId: string | null;
  branch: string | null;
  prUrl: string | null;
  summary: string | null;
  url: string;
};

/** Optional fetch override used in unit tests. */
export type CursorFetchFn = (
  apiKey: string,
  url: string,
  init: RequestInit,
) => Promise<Response>;

const FINISHED_STATUSES = new Set(["FINISHED", "COMPLETED", "SUCCEEDED"]);
const ERROR_STATUSES = new Set(["ERROR", "FAILED", "EXPIRED", "CANCELLED"]);

/** Fetches GET /v1/agents/{id} and its latest run from Cursor Cloud Agents API. */
export async function fetchCursorAgentStatus(
  apiKey: string,
  agentId: string,
  fetchFn: CursorFetchFn = cursorFetch,
): Promise<CursorAgentStatus> {
  const agentUrl = `https://api.cursor.com/v1/agents/${encodeURIComponent(agentId)}`;
  const agentResp = await fetchFn(apiKey, agentUrl, { method: "GET" });
  const agentRaw = await agentResp.text();
  if (!agentResp.ok) {
    throw new Error(
      `Cursor agent status ${agentResp.status}: ${parseCursorError(agentRaw)}`,
    );
  }

  const parsedAgent = parseJson(agentRaw);
  const root = isRecord(parsedAgent) ? parsedAgent : {};
  const agentObj = isRecord(root.agent) ? root.agent : root;
  const latestRun = await fetchLatestRun(apiKey, `${agentUrl}/runs`, fetchFn);

  const status = (
    firstString(latestRun?.status, agentObj.status) ?? "UNKNOWN"
  ).toUpperCase();
  const runId = firstString(latestRun?.id, latestRun?.runId);
  const branch = firstString(
    nestedString(latestRun, "target", "branchName"),
    latestRun?.branchName,
    latestRun?.branch,
    nestedString(agentObj, "target", "branchName"),
    agentObj.branchName,
    agentObj.branch,
  );
  const prUrl = firstString(
    nestedString(latestRun, "target", "prUrl"),
    latestRun?.prUrl,
    latestRun?.pr_url,
    nestedString(agentObj, "target", "prUrl"),
    agentObj.prUrl,
    agentObj.pr_url,
  );
  const summary = firstString(
    latestRun?.summary,
    latestRun?.resultSummary,
    agentObj.summary,
  );
  const url =
    firstString(nestedString(agentObj, "target", "url"), agentObj.url) ??
    `https://cursor.com/agents/${agentId}`;

  return { status, runId, branch, prUrl, summary, url };
}

/** Classifies a Cursor agent/run status into a terminal handoff status, or null while running. */
export function classifyTerminalStatus(
  status: string,
): "finished" | "error" | null {
  const normalized = status.trim().toUpperCase();
  if (FINISHED_STATUSES.has(normalized)) {
    return "finished";
  }
  if (ERROR_STATUSES.has(normalized)) {
    return "error";
  }
  return null;
}

/** Fetches the latest run from GET /v1/agents/{id}/runs; returns null if unavailable. */
async function fetchLatestRun(
  apiKey: string,
  runsUrl: string,
  fetchFn: CursorFetchFn,
): Promise<RawCursorRecord | null> {
  try {
    const resp = await fetchFn(apiKey, runsUrl, { method: "GET" });
    if (!resp.ok) {
      return null;
    }
    const list = extractRunsList(parseJson(await resp.text()));
    return list.length ? pickLatestRun(list) : null;
  } catch (error) {
    console.warn(
      "[cursor-handoff] failed to fetch latest run:",
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
}
