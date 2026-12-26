import type {
  CrmAlertsClientRow,
  CrmAlertsCommLogRow,
  CrmAlertsSeoUpdateRow,
} from "./buildAlertRows";

export function mulberry32(seed: number): () => number {
  return function rand() {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(r: () => number, items: Array<T>): T {
  const index = Math.min(items.length - 1, Math.floor(r() * items.length));
  return items[index] as T;
}

const SERVICES: Array<Array<string>> = [["seo"], ["ppc"], ["seo", "ppc"], []];
const STATUSES: Array<string | null> = [
  "up",
  "stable",
  "down",
  "sent",
  "pending",
  null,
];
const TIERS: Array<string | null> = ["A", "B", "C", null];

export function seededClients(
  r: () => number,
  n: number,
): Array<CrmAlertsClientRow> {
  return Array.from({ length: n }, (_, i) => ({
    id: `c${i}`,
    name: pick(r, ["אלפא", "בטא", "גמא", "דלתא"]) + i,
    tier: pick(r, TIERS),
    services: [...pick(r, SERVICES)],
  }));
}

export function seededCommLogs(
  r: () => number,
  clients: Array<CrmAlertsClientRow>,
): Array<CrmAlertsCommLogRow> {
  return clients
    .filter(() => r() > 0.35)
    .map((c) => ({
      client_id: c.id,
      status: pick(r, STATUSES),
      created_at: new Date(
        Date.now() - Math.floor(r() * 120) * 86400000,
      ).toISOString(),
    }));
}

export function seededSeoUpdates(
  r: () => number,
  clients: Array<CrmAlertsClientRow>,
): Array<CrmAlertsSeoUpdateRow> {
  const rows: Array<CrmAlertsSeoUpdateRow> = [];
  for (const c of clients) {
    if (!(c.services ?? []).includes("seo")) {
      continue;
    }
    const months = Math.floor(r() * 4);
    for (let m = 0; m < months; m++) {
      rows.push({
        client_id: c.id,
        month: `2025-${String(m + 1).padStart(2, "0")}`,
        status: pick(r, ["up", "stable", "down"]),
      });
    }
  }
  return rows;
}
