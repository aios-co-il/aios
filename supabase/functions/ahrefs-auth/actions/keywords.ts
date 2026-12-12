/* eslint-disable @typescript-eslint/no-explicit-any */
import { json } from "../responses.ts";
import { ahrefsGet, todayIso } from "./ahrefs-api.ts";

const KEYWORD_FIELDS =
  "keyword,best_position,best_position_prev,best_position_url,best_position_url_prev,sum_traffic,sum_traffic_prev,volume,volume_prev,keyword_difficulty,keyword_difficulty_prev,cpc,cpc_prev";

/** The organic-keywords URL for the request body's target and options. */
function keywordsUrl(body: Record<string, any>, target: string): URL {
  const kwUrl = new URL(
    "https://api.ahrefs.com/v3/site-explorer/organic-keywords",
  );
  kwUrl.searchParams.set("target", target);
  kwUrl.searchParams.set("country", body.country || "il");
  kwUrl.searchParams.set("mode", "domain");
  kwUrl.searchParams.set("date", body.date || todayIso());
  if (body.date_compared) {
    kwUrl.searchParams.set("date_compared", body.date_compared);
  }
  kwUrl.searchParams.set("limit", String(body.limit || 50));
  kwUrl.searchParams.set("select", KEYWORD_FIELDS);
  kwUrl.searchParams.set("order_by", "best_position:asc");
  return kwUrl;
}

/** The answer for a failed keywords request; quota exhaustion is a soft 200. */
function keywordsFailure(errText: string, status: number): Response {
  const isQuotaError =
    /API units? limit/i.test(errText) || /units? left:\s*0/i.test(errText);
  if (isQuotaError) {
    return json({
      success: false,
      error: "quota_exceeded",
      message:
        "מכסת ה-API של Ahrefs נגמרה. נסה שוב בחודש הבא או שדרג את החשבון.",
      data: { keywords: [] },
    });
  }
  return json({ error: "Failed to fetch keywords", details: errText }, status);
}

/** "fetch-keywords": a domain's organic keywords, optionally vs an earlier date. */
export async function fetchKeywords(
  req: Request,
  apiKey: string,
): Promise<Response> {
  const body = await req.json().catch(() => ({}));
  const target = body.target;
  if (!target) {
    return json({ error: "Missing target domain" }, 400);
  }
  const kwResp = await ahrefsGet(keywordsUrl(body, target), apiKey);
  if (!kwResp.ok) {
    const errText = await kwResp.text();
    console.error("Ahrefs keywords fetch failed:", errText);
    return keywordsFailure(errText, kwResp.status);
  }
  const kwData = await kwResp.json();
  return json({ success: true, data: kwData });
}
