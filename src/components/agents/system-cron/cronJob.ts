/** One pg_cron job with its last run and 7-day counts (`list_system_cron_jobs`). */
export interface CronJob {
  jobid: number;
  jobname: string;
  schedule: string;
  active: boolean;
  command: string;
  last_run_at: string | null;
  last_status: string | null;
  last_duration_ms: number | null;
  last_return_message: string | null;
  success_count_7d: number;
  fail_count_7d: number;
}

/** Schedules offered in the edit dialog; `__custom` keeps the typed expression. */
export const CRON_PRESETS = [
  { label: "כל דקה", value: "* * * * *" },
  { label: "כל 5 דקות", value: "*/5 * * * *" },
  { label: "כל שעה", value: "0 * * * *" },
  { label: "כל 6 שעות", value: "0 */6 * * *" },
  { label: "כל יום ב-04:00", value: "0 4 * * *" },
  { label: "כל יום ב-05:00", value: "0 5 * * *" },
  { label: "כל יום ב-08:00", value: "0 8 * * *" },
  { label: "כל יום ב-09:00", value: "0 9 * * *" },
  { label: "פעמיים ביום (05:00, 14:00)", value: "0 5,14 * * *" },
  { label: "מותאם אישית...", value: "__custom" },
];
