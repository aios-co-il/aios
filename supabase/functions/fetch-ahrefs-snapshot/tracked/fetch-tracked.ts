import { numericMetric } from "../keyword-metrics.ts";
import type { Json } from "../../_shared/database.types.ts";
import { ahrefsHeaders } from "../domain.ts";
import { type JsonObject, jsonObjects } from "../json.ts";

/** A tracked keyword as reports store it. */
export type TrackedKeyword = {
  keyword: string;
  position: Json;
  position_prev_month: Json;
  traffic: Json;
  traffic_prev_month: Json;
  volume: number | null;
  kd: number | null;
  cpc: number | null;
  url: Json;
  country: Json;
  location: Json;
  language: Json;
  tags: Json;
  _source: string;
  _device: string | null;
};

const SELECT_FIELDS = [
  "keyword",
  "position",
  "position_prev",
  "best_position",
  "best_position_prev",
  "volume",
  "keyword_difficulty",
  "cost_per_click",
  "traffic",
  "traffic_prev",
  "url",
  "country",
  "location",
  "language",
  "tags",
].join(",");

/**
 * The project's tracked keywords from Rank Tracker (free endpoints): the
 * latest of the last 15 days with rows, desktop and mobile, else the
 * project's keyword list without ranks.
 */
export async function fetchTrackedKeywords(
  apiKey: string,
  pid: string | number,
): Promise<{ tracked: Array<TrackedKeyword>; source: string | null }> {
  const trackedByKey = new Map<string, TrackedKeyword>();

  /** Adds each keyword row once per keyword, country, location and language. */
  function addRows(rows: Array<JsonObject>, source: string, device?: string) {
    for (const row of rows) {
      if (!row || typeof row.keyword !== "string" || !row.keyword.trim()) {
        continue;
      }
      const n = normalizeTracked(row, source, device);
      const key = [
        n.keyword.toLowerCase(),
        n.country,
        n.location,
        n.language,
      ].join("|");
      if (!trackedByKey.has(key)) {
        trackedByKey.set(key, n);
      }
    }
  }

  for (const trackerDate of trackerDates()) {
    const compared = new Date(`${trackerDate}T00:00:00Z`);
    compared.setUTCDate(compared.getUTCDate() - 30);
    const comparedDate = compared.toISOString().split("T")[0];
    for (const device of ["desktop", "mobile"]) {
      const url =
        `https://api.ahrefs.com/v3/rank-tracker/overview` +
        `?project_id=${encodeURIComponent(String(pid))}` +
        `&device=${device}&date=${trackerDate}&date_compared=${comparedDate}` +
        `&select=${encodeURIComponent(SELECT_FIELDS)}&limit=1000&volume_mode=monthly&output=json`;
      const r = await fetch(url, { headers: ahrefsHeaders(apiKey) });
      if (r.ok) {
        const j = await r.json();
        const overviews = jsonObjects(j?.overviews);
        addRows(overviews, "rank-tracker-overview", device);
        console.log(
          `tracked_only Rank Tracker: project=${pid} date=${trackerDate} device=${device} rows=${overviews.length}`,
        );
      } else {
        const errTxt = await r.text();
        console.warn(
          `tracked_only Rank Tracker failed: project=${pid} date=${trackerDate} device=${device} status=${r.status} body=${errTxt.slice(0, 200)}`,
        );
      }
    }
    if (trackedByKey.size > 0) {
      break;
    }
  }
  if (trackedByKey.size === 0) {
    const url = `https://api.ahrefs.com/v3/management/project-keywords?project_id=${encodeURIComponent(String(pid))}&output=json`;
    const r = await fetch(url, { headers: ahrefsHeaders(apiKey) });
    if (r.ok) {
      const j = await r.json();
      const rows = jsonObjects(j?.keywords);
      addRows(rows, "management-project-keywords");
      console.log(
        `tracked_only Project Keywords fallback: project=${pid} rows=${rows.length}`,
      );
    }
  }
  const tracked = Array.from(trackedByKey.values());
  return { tracked, source: tracked[0]?._source ?? null };
}

/** Today and the 14 days before it (UTC), newest first. */
function trackerDates(): Array<string> {
  const today = new Date().toISOString().split("T")[0];
  const dates: Array<string> = [];
  for (let i = 0; i <= 14; i++) {
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - i);
    dates.push(d.toISOString().split("T")[0]);
  }
  return dates;
}

/** A Rank Tracker or project-keywords row in the stored shape. */
function normalizeTracked(
  k: JsonObject,
  source: string,
  device?: string,
): TrackedKeyword {
  return {
    keyword: String(k.keyword || "").trim(),
    position: k.position ?? k.best_position ?? null,
    position_prev_month: k.position_prev ?? k.best_position_prev ?? null,
    traffic: k.traffic ?? 0,
    traffic_prev_month: k.traffic_prev ?? 0,
    volume: numericMetric(k.volume ?? 0),
    kd: numericMetric(k.keyword_difficulty),
    cpc: numericMetric(k.cost_per_click),
    url: k.url ?? "",
    country: k.country ?? null,
    location: k.location ?? null,
    language: k.language ?? k.language_code ?? null,
    tags: Array.isArray(k.tags) ? k.tags : [],
    _source: source,
    _device: device ?? null,
  };
}
