/** Seeded rows for the match-recordings-calendar characterization test: recordings, calendar events and tokens. */
import { pick } from "../_shared/testing/seeded.ts";

export const NOW = "2026-12-12T10:30:00Z";
export const BASE = Date.parse(NOW) - 3 * 86_400_000;
export const SERVICE_JWT = `h.${btoa('{"role":"service_role"}').replace(/=+$/, "")}.s`;
export const HOUR = 3_600_000;

/** The usual value most of the time, else one of the odd ones. */
export function mostly<T>(r: () => number, usual: T, odd: ReadonlyArray<T>): T {
  return r() < 0.75 ? usual : pick(r, odd);
}

export function iso(ms: number): string {
  return new Date(ms).toISOString();
}

export function recordings(r: () => number): Array<Record<string, unknown>> {
  return Array.from({ length: Math.floor(r() * 6) }, (_, i) => ({
    id: `rec${i}`,
    tenant_id: "t1",
    meeting_id: pick(r, [`m${i}`, `m${i % 2}`, null]),
    source: mostly(r, "zoom", ["recall", "google_meet", null]),
    meeting_topic: pick(r, ["Zoom meeting", "Acme weekly", "Teams call", null]),
    start_time: mostly(r, iso(BASE + i * HOUR), [null, "bad"]),
    duration: pick(r, [30, 0, null, 90]),
    host_email: pick(r, ["u1@x.co", null]),
    client_id: pick(r, [null, null, "c1"]),
    calendar_event_id: null,
  }));
}

export function events(r: () => number): Array<Record<string, unknown>> {
  return Array.from({ length: Math.floor(r() * 6) }, (_, i) => {
    const start = BASE + i * HOUR + (Math.floor(r() * 7) - 3) * 600_000;
    return {
      id: mostly(r, `e${i}`, [undefined, "e0"]),
      status: mostly(r, "confirmed", ["cancelled"]),
      summary: mostly(r, "Acme Ltd weekly", [
        "פגישת סטטוס",
        "Team",
        "",
        "פגישה",
      ]),
      description: mostly(r, "https://zoom.us/j/1", ["", "meet.google.com/x"]),
      start: mostly(r, { dateTime: iso(start) }, [{ date: "2026-12-09" }]),
      end: mostly(r, { dateTime: iso(start + HOUR) }, [undefined]),
    };
  });
}

export function token(r: () => number, user: string): Record<string, unknown> {
  return {
    user_id: user,
    access_token: `at-${user}`,
    refresh_token: pick(r, [null, `rt-${user}`]),
    expires_at: mostly(r, "2026-12-12T12:00:00Z", ["2026-12-12T10:00:00Z"]),
    google_email: `${user}@x.co`,
    needs_reconnect: r() < 0.15,
  };
}
