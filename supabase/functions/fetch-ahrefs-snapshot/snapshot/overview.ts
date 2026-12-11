import { ahrefsHeaders } from "../domain.ts";
import { isJsonObject, type JsonObject, jsonResponse } from "../json.ts";

export const METRICS_SELECT =
  "domain_rating,org_traffic,org_keywords,backlinks,refdomains";

/** The Site Explorer target settings that answered, and on which date. */
export type OverviewTarget = { date: string; mode: string; protocol: string };

/** The domain's overview metrics, or the failed attempt's error answer. */
export type OverviewResult =
  | { ok: true; metrics: JsonObject; target: OverviewTarget }
  | { ok: false; response: Response };

const BASE_MODES: Array<{ mode: string; protocol: string }> = [
  { mode: "subdomains", protocol: "both" },
  { mode: "exact", protocol: "both" },
  { mode: "domain", protocol: "both" },
  { mode: "subdomains", protocol: "https" },
  { mode: "exact", protocol: "https" },
  { mode: "domain", protocol: "https" },
];

/**
 * The domain overview (snapshot). Tries each mode / protocol, the hinted one
 * first, and for each the last 15 days: a new Ahrefs project may have no
 * snapshot yet for the exact combination. A 401 or 403 stops at once.
 */
export async function fetchOverview(
  apiKey: string,
  domain: string,
  hintMode: string | undefined,
  hintProtocol: string | undefined,
): Promise<OverviewResult> {
  let lastErr = "";
  let lastStatus = 0;
  for (const { mode, protocol } of tryModes(hintMode, hintProtocol)) {
    for (const d of tryDates()) {
      const overviewUrl = `https://api.ahrefs.com/v3/site-explorer/metrics?target=${encodeURIComponent(domain)}&date=${d}&protocol=${protocol}&mode=${mode}&output=json&volume_mode=monthly&select=${METRICS_SELECT}`;
      const overviewRes = await fetch(overviewUrl, {
        headers: ahrefsHeaders(apiKey),
      });
      if (overviewRes.ok) {
        const overviewJson = await overviewRes.json();
        console.log(
          `Ahrefs overview OK: domain=${domain} date=${d} mode=${mode} protocol=${protocol}`,
        );
        if (!overviewJson) {
          return {
            ok: false,
            response: overviewFailed(domain, lastErr, lastStatus),
          };
        }
        return {
          ok: true,
          metrics: metricsOf(overviewJson),
          target: { date: d, mode, protocol },
        };
      }
      lastErr = await overviewRes.text();
      lastStatus = overviewRes.status;
      console.warn(
        `Ahrefs overview failed: domain=${domain} date=${d} mode=${mode} protocol=${protocol} status=${overviewRes.status} body=${lastErr.slice(0, 200)}`,
      );
      if (overviewRes.status === 401 || overviewRes.status === 403) {
        return {
          ok: false,
          response: overviewFailed(domain, lastErr, lastStatus),
        };
      }
    }
  }
  return { ok: false, response: overviewFailed(domain, lastErr, lastStatus) };
}

/** The metrics object of a Site Explorer metrics answer. */
export function metricsOf(json: unknown): JsonObject {
  const metrics = isJsonObject(json) ? json.metrics || json : json;
  return isJsonObject(metrics) ? metrics : {};
}

/** Today and the 14 days before it (UTC), newest first. */
function tryDates(): Array<string> {
  const today = new Date().toISOString().split("T")[0];
  const dates: Array<string> = [today];
  for (let i = 1; i <= 14; i++) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    dates.push(d.toISOString().split("T")[0]);
  }
  return dates;
}

/** The modes to try: the picker's mode / protocol first when it sent one. */
function tryModes(
  hintMode: string | undefined,
  hintProtocol: string | undefined,
): Array<{ mode: string; protocol: string }> {
  if (!(hintMode || hintProtocol)) {
    return BASE_MODES;
  }
  const first = {
    mode: hintMode || "subdomains",
    protocol: hintProtocol || "both",
  };
  return [
    first,
    ...BASE_MODES.filter(
      (m) => !(m.mode === first.mode && m.protocol === first.protocol),
    ),
  ];
}

/** The answer when no overview could be fetched, with a Hebrew hint. */
function overviewFailed(
  domain: string,
  lastErr: string,
  lastStatus: number,
): Response {
  const denied = lastStatus === 401 || lastStatus === 403;
  return jsonResponse(
    {
      error: "Ahrefs overview fetch failed",
      details: lastErr || "No snapshot found",
      status: lastStatus,
      domain,
      hint:
        lastStatus === 404
          ? "אין snapshot זמין ב-Ahrefs עבור הדומיין הזה. ייתכן שהפרויקט נוצר זה עתה ו-Ahrefs עדיין לא ביצעה crawl ראשון (תהליך שיכול לקחת 24-48 שעות)."
          : denied
            ? "מפתח Ahrefs API לא תקין או חסר הרשאות."
            : "בדוק שהדומיין נכון ושיש לך גישה אליו ב-Ahrefs.",
    },
    denied ? 401 : 404,
  );
}
