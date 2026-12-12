export interface CheckRow {
  tenant_id: string | null;
  service: string;
  status: "ok" | "warn" | "down";
  latency_ms: number | null;
  detail: string;
}
