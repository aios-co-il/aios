import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, XCircle } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Database } from "@/integrations/supabase/types";

type CronRun =
  Database["public"]["Functions"]["get_cron_job_history"]["Returns"][number];

/** The job's last 50 runs, newest first, each with its outcome and output. */
export function CronHistoryList({
  jobid,
  embedded = false,
}: {
  jobid: number;
  embedded?: boolean;
}) {
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["cron-history", jobid],
    queryFn: () => listRuns(jobid),
  });

  if (isLoading) {
    return (
      <div className="text-center py-8 text-muted-foreground">טוען...</div>
    );
  }
  if (rows.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        אין הרצות
      </div>
    );
  }

  return (
    <ScrollArea
      className={
        embedded ? "flex-1 min-h-0 mt-4" : "h-[calc(100vh-120px)] mt-4"
      }
    >
      <div className="space-y-2 pl-2">
        {rows.map((r) => (
          <CronRunRow key={r.runid} run={r} />
        ))}
      </div>
    </ScrollArea>
  );
}

/** One run: when it started, how long it took and what it returned. */
function CronRunRow({ run }: { run: CronRun }) {
  const ok = run.status === "succeeded";

  return (
    <div
      className={`rounded-lg border p-3 text-xs ${ok ? "bg-green-50/50 border-green-200" : "bg-red-50/50 border-red-200"}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {ok ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
          ) : (
            <XCircle className="h-3.5 w-3.5 text-red-600" />
          )}
          <span className="font-medium">
            {format(new Date(run.start_time), "dd/MM HH:mm:ss")}
          </span>
        </div>
        {run.duration_ms != null && (
          <span className="text-muted-foreground">{run.duration_ms}ms</span>
        )}
      </div>
      {run.return_message && (
        <p className="mt-1 font-mono text-[10px] text-muted-foreground line-clamp-3 break-all">
          {run.return_message}
        </p>
      )}
    </div>
  );
}

/** Read the job's run history (`get_cron_job_history`, 50 rows). */
async function listRuns(jobid: number) {
  const { data, error } = await supabase.rpc("get_cron_job_history", {
    p_jobid: jobid,
    p_limit: 50,
  });
  if (error) {
    throw error;
  }
  return data ?? [];
}
