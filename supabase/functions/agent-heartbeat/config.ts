export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

type HeartbeatAction =
  | {
      type: "overdue_worker_nudged";
      task_id: string;
      task_title: string;
      ok: boolean;
    }
  | { type: "overdue_worker_failed"; task_id: string; error: string }
  | { type: "stale_task_released"; task_id: string; task_title: string }
  | { type: "daily_digest_sent"; to: string | null; anomalies: number };
