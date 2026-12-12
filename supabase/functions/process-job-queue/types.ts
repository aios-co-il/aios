// The job a claim hands out, the client and the context jobs run in.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** The service-role client the queue is worked with. */
export function queueClient(url: string, key: string) {
  return createClient(url, key);
}

export type QueueClient = ReturnType<typeof queueClient>;

/** A claimed job_queue row. */
export type QueueJob = {
  id: string;
  tenant_id: string;
  job_type: string;
  payload: {
    provider?: string;
    function_name?: string;
    data?: unknown;
  } | null;
};

/** The service-role client and the key its function calls carry. */
export type QueueContext = {
  supabase: QueueClient;
  supabaseUrl: string;
  supabaseKey: string;
};

/** How one job ended. */
export type JobOutcome = { success: boolean; error: string | null };
