// Seeded requests for handler.characterization.test.ts: the caller's
// authorization and the body a cron or a manual trigger sends.
import { PULSE_MANUAL_TRIGGER_SOURCE } from "../_shared/pulse/manual-trigger-source.ts";

/** mulberry32: the same numbers for the same seed. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A service_role JWT for `ref`, unsigned (the handler reads only the payload). */
function jwt(role: string, ref?: string): string {
  const payload = btoa(JSON.stringify({ role, ref })).replace(/=+$/, "");
  return `Bearer h.${payload}.s`;
}

export const AUTHS = [
  "Bearer service-key",
  "Bearer cron-secret",
  null,
  "Bearer nope",
  jwt("service_role"),
  jwt("anon"),
  jwt("service_role", "other-ref"),
];

/** The request body: a cron, a deliver run or a manual trigger. */
export function bodyOf(r: () => number, pick: <T>(l: Array<T>) => T): unknown {
  const manual = { source: PULSE_MANUAL_TRIGGER_SOURCE };
  return pick<unknown>([
    {},
    {},
    { deliver: true },
    { deliver: true, tenant_id: "org1" },
    { deliver: true, force_delivery: true, ...manual },
    {
      deliver: true,
      force_delivery: true,
      ...manual,
      campaigner_name: " Dana ",
    },
    { deliver: true, preview_only: true, force_delivery: true, ...manual },
    { deliver: true, preview_only: true },
    { retention_daily: true },
    { instant_alerts: r() < 0.5, deliver: r() < 0.5 },
  ]);
}
