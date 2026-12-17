import { serviceClient } from "../_shared/supabase-clients.ts";
import type { CursorHandoffStore } from "./cursor-handoff-types.ts";

export type {
  ActiveRouteTarget,
  CursorHandoffRow,
  CursorHandoffStore,
  NewCursorHandoff,
} from "./cursor-handoff-types.ts";

/** Creates the production Supabase-backed store (every query is strictly tenant-scoped). */
export function createCursorHandoffStore(): CursorHandoffStore {
  return {
    async findActiveRoute(tenantId, replySession) {
      const sb = serviceClient();
      const { data: route, error: routeError } = await sb
        .from("carmen_project_routes")
        .select("id, label")
        .eq("tenant_id", tenantId)
        .eq("cloud_session_id", replySession)
        .eq("active", true)
        .eq("purpose", "chat")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (routeError) {
        throw new Error(`route lookup failed: ${routeError.message}`);
      }
      if (!route) {
        return null;
      }

      const { data: reqRow, error: reqError } = await sb
        .from("carmen_project_requests")
        .select("conversation_id")
        .eq("tenant_id", tenantId)
        .eq("route_id", route.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (reqError) {
        throw new Error(
          `route conversation lookup failed: ${reqError.message}`,
        );
      }
      if (!reqRow?.conversation_id) {
        throw new Error(`route ${route.label} has no conversation yet`);
      }

      return {
        routeId: route.id,
        label: route.label,
        conversationId: reqRow.conversation_id,
      };
    },

    async countRecentLaunches(tenantId, sinceIso) {
      const { count, error } = await serviceClient()
        .from("cursor_handoffs")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .gt("created_at", sinceIso);
      if (error) {
        throw new Error(`rate limit check failed: ${error.message}`);
      }
      return count ?? 0;
    },

    async insertHandoff(row) {
      const { error } = await serviceClient().from("cursor_handoffs").insert({
        id: row.id,
        tenant_id: row.tenantId,
        route_id: row.routeId,
        conversation_id: row.conversationId,
        reply_session: row.replySession,
        cursor_agent_id: row.cursorAgentId,
        agent_name: row.agentName,
        task: row.task,
        status: "sent",
      });
      if (error) {
        throw new Error(`failed to record cursor handoff: ${error.message}`);
      }
    },

    async findHandoff(tenantId, handoffId) {
      const { data, error } = await serviceClient()
        .from("cursor_handoffs")
        .select(
          "id, tenant_id, route_id, conversation_id, reply_session, cursor_agent_id, agent_name, run_id, task, status, pr_url",
        )
        .eq("id", handoffId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (error) {
        throw new Error(`handoff lookup failed: ${error.message}`);
      }
      return data;
    },

    async updateCheckSnapshot(tenantId, handoffId, patch) {
      const update: {
        last_checked_at: string;
        run_id?: string;
        pr_url?: string;
      } = { last_checked_at: patch.lastCheckedAt };
      if (patch.runId) {
        update.run_id = patch.runId;
      }
      if (patch.prUrl) {
        update.pr_url = patch.prUrl;
      }
      const { error } = await serviceClient()
        .from("cursor_handoffs")
        .update(update)
        .eq("id", handoffId)
        .eq("tenant_id", tenantId);
      if (error) {
        throw new Error(`handoff status update failed: ${error.message}`);
      }
    },
  };
}
