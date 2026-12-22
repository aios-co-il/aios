import type {
  RecordedReply,
  RecordedRequest,
} from "@/components/integration-settings/recordedSupabase.test-fixture";

export const savedRow = {
  id: "row-1",
  tenant_id: "tenant-1",
  integration_type: "manychat",
  is_active: true,
  api_token_last_4: "y-1",
  settings: {
    meeting_trigger_name: "booked",
    meeting_custom_fields: { meeting_date: "101", contact_name: "104" },
  },
};

export const runningJob = {
  id: "job-1",
  status: "running",
  created_at: "2026-12-01T00:00:00Z",
  progress: {
    processed: 3,
    failed: 1,
    remaining: 6,
    conflicts: 0,
    total: 10,
    results: [
      {
        leadId: "aaaaaaaa-1111",
        leadName: "Dana",
        success: true,
        subscriberId: "s1",
      },
      {
        leadId: "bbbbbbbb-2222",
        success: false,
        skipped: true,
        error: "duplicate phone",
      },
      {
        leadId: "cccccccc-3333",
        leadName: "Omer",
        success: false,
        error: "bad phone",
      },
    ],
  },
};

/** Options for one test's backend. */
export interface ManyChatBackendOptions {
  row?: unknown;
  job?: unknown;
  toSync?: number;
  conflicts?: number;
  startReply?: unknown;
}

/** Answer the page's reads and edge calls. */
export function manyChatResponder(options: ManyChatBackendOptions) {
  return (request: RecordedRequest): RecordedReply | undefined => {
    const { path } = request;
    if (path.startsWith("/rest/v1/tenant_integrations")) {
      return {
        body: request.method === "GET" && options.row ? [options.row] : [],
      };
    }
    if (path.startsWith("/rest/v1/sync_jobs")) {
      return { body: options.job ? [options.job] : [] };
    }
    if (path.startsWith("/rest/v1/leads")) {
      const count = path.includes("SYNC_CONFLICT")
        ? (options.conflicts ?? 0)
        : (options.toSync ?? 0);
      return { body: [], headers: { "content-range": `*/${count}` } };
    }
    if (path === "/functions/v1/get-manychat-tags") {
      return { body: { tags: [{ id: 5, name: "VIP" }] } };
    }
    if (path === "/functions/v1/start-sync-job") {
      return { body: options.startReply ?? { jobId: "job-2" } };
    }
    if (path === "/functions/v1/stop-sync-job") {
      return { body: { ok: true } };
    }
    return undefined;
  };
}
