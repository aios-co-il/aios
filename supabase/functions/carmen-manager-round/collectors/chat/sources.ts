/**
 * Production wiring of the chat collector's reads and model calls: the
 * round's service-role client (every query names the tenant) and the
 * tenant's own Carmen brain (tenant-model.ts), metered under the tenant with
 * source manager_round:chat.
 */
import { tenantAppLink } from "../../app-link.ts";
import { tenantModelAsker } from "../../tenant-model.ts";
import type { CollectorContext } from "../types.ts";
import {
  type ActivityQuery,
  type ActivityRead,
  loadThreadActivity,
  loadUnlinkedGroups,
  type UnlinkedGroupRow,
} from "./activity.ts";
import { type CallsRead, loadCompletedCalls } from "./calls.ts";
import { type DirectoryQuery, loadChatDirectory } from "./directory.ts";
import { CALL_MS, type ClassifyPorts } from "./classify.ts";
import { type MonitoredLines, monitoredLines } from "./connections.ts";
import type { LiveChatFinding } from "./gate.ts";
import { loadClosedChatKeys, loadLiveChatFindings } from "./live.ts";
import { CHAT_LLM_SOURCE } from "./llm-meter.ts";
import { createReviewCache } from "./review-cache.ts";
import { loadStaffKeys } from "./roster.ts";
import type { ChatDirectory } from "./wa-link.ts";

export type ChatSources = {
  lines(): Promise<MonitoredLines>;
  activity(query: ActivityQuery): Promise<ActivityRead>;
  unlinked(query: ActivityQuery): Promise<Array<UnlinkedGroupRow>>;
  staffKeys(tenantIds: Array<string>, since: Date): Promise<Set<string>>;
  calls(
    tenantIds: Array<string>,
    clientIds: Array<string>,
    since: Date,
  ): Promise<CallsRead>;
  live(): Promise<Array<LiveChatFinding>>;
  /** `kind|fingerprint` of closed findings about messages since `since`. */
  closed(since: Date): Promise<Set<string>>;
  /** `<app>/t/<slug>/chat/`, or null without APP_URL or a slug. */
  chatLinkBase(): Promise<string | null>;
  /** Groups and client phones to link the chats in WhatsApp; empty when the read fails. */
  directory(query: DirectoryQuery): Promise<ChatDirectory>;
  classify: ClassifyPorts;
};

/** The sources of one tenant run; `appUrl` is the AIOS app (APP_URL). */
export function dbChatSources(
  ctx: CollectorContext,
  collectorId: string,
  appUrl: string | null,
): ChatSources {
  const { db, tenantId } = ctx;
  return {
    lines: () => monitoredLines(db, tenantId),
    activity: (query) => loadThreadActivity(db, query, collectorId),
    unlinked: (query) => loadUnlinkedGroups(db, query),
    staffKeys: (tenantIds, since) => loadStaffKeys(db, tenantIds, since),
    calls: (tenantIds, clientIds, since) =>
      loadCompletedCalls(db, tenantIds, clientIds, since),
    live: () => loadLiveChatFindings(db, tenantId, collectorId),
    closed: (since) => loadClosedChatKeys(db, tenantId, collectorId, since),
    chatLinkBase: () => tenantAppLink(db, tenantId, appUrl, "chat/"),
    directory: (query) => loadChatDirectory(db, query),
    classify: {
      cache: createReviewCache(db, tenantId),
      // The round budget only leaves CALL_MS for the call: a slow reply is
      // cut there and counts as the model being down.
      ask: tenantModelAsker(db, tenantId, {
        source: CHAT_LLM_SOURCE,
        timeoutMs: CALL_MS,
      }),
    },
  };
}
