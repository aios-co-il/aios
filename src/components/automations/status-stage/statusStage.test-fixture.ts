/**
 * A recording stand-in for the supabase client the status/stage pickers read
 * lead statuses and pipeline stages with. Each test sets `catalogState` before
 * rendering; every query is logged in `catalogState.log`.
 */
type Row = Record<string, unknown>;

export const catalogState = {
  mode: "ok" as "ok" | "pending" | "error" | "slow-statuses" | "slow-stages",
  statuses: [] as Array<Row>,
  stages: [] as Array<Row>,
  log: [] as Array<string>,
};

export const LEAD_STATUSES: Array<Array<Row>> = [
  [],
  [
    { status_key: "new", label: "חדש" },
    { status_key: "won", label: "נסגר" },
  ],
  [
    { status_key: "new", label: "חדש" },
    { status_key: "active", label: "פעיל-ליד" },
    { status_key: "lost", label: "אבוד" },
  ],
];

export const PIPELINE_STAGES: Array<Array<Row>> = [
  [],
  [
    { stage_key: "new", label: "שלב חדש" },
    { stage_key: "meeting", label: "פגישה" },
  ],
  [{ stage_key: "proposal", label: "הצעה" }],
];

/** The fake `supabase` export. */
export const fakeCatalogClient = {
  from(table: string) {
    const calls: Array<string> = [`from(${table})`];
    const chain = {
      select(cols: string) {
        calls.push(`select(${cols})`);
        return chain;
      },
      eq(col: string, val: unknown) {
        calls.push(`eq(${col},${String(val)})`);
        return chain;
      },
      order(col: string) {
        calls.push(`order(${col})`);
        catalogState.log.push(calls.join("."));
        const slow =
          catalogState.mode === "pending" ||
          (catalogState.mode === "slow-statuses" &&
            table === "lead_statuses") ||
          (catalogState.mode === "slow-stages" &&
            table === "lead_pipeline_stages");
        if (slow) {
          return new Promise(() => {});
        }
        if (catalogState.mode === "error") {
          return Promise.resolve({ data: null, error: new Error("down") });
        }
        const data =
          table === "lead_statuses"
            ? catalogState.statuses
            : catalogState.stages;
        return Promise.resolve({ data, error: null });
      },
    };
    return chain;
  },
};
