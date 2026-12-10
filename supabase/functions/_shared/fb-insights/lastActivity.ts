/**
 * The last edit to a campaign, ad set or ad in a Meta ad account, read from its activity log
 * (`/act_<id>/activities`), for the pulse's "last change" column.
 *
 * The log can hold hundreds of entries a month (each new ad logs several status changes), so
 * one page of 100 can miss the newest edits. This follows the pages, within a time budget,
 * and keeps the newest entry it sees, whatever order Meta returns them in.
 */

export type LastMetaActivity = {
  at: string | null;
  type: string | null;
  actor: string | null;
  object: string | null;
  availability: string;
  fetched_at?: string;
};

type Activity = {
  event_time?: string;
  date_time_in_timezone?: string;
  event_type?: string;
  translated_event_type?: string;
  actor_name?: string;
  object_id?: string;
  object_name?: string;
  object_type?: string;
};

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** Meta names ads "ad groups" and campaigns "campaign groups" in older parts of the API. */
const META_ACTIVITY_OBJECTS = new Set([
  "CAMPAIGN",
  "CAMPAIGN_GROUP",
  "AD_SET",
  "ADSET",
  "AD",
  "AD_GROUP",
  "ADGROUP",
]);
const MAX_PAGES = 6;
const TIME_BUDGET_MS = 6000;

function empty(availability: string): LastMetaActivity {
  return { at: null, type: null, actor: null, object: null, availability };
}

function activityTime(activity: Activity): number {
  const time = new Date(
    activity.event_time || activity.date_time_in_timezone || 0,
  ).getTime();
  return Number.isFinite(time) ? time : 0;
}

function isAdObject(activity: Activity): boolean {
  return META_ACTIVITY_OBJECTS.has(
    String(activity?.object_type || "").toUpperCase(),
  );
}

/**
 * True when the page runs strictly newest first, so later pages hold only older entries.
 * A one-entry or same-second page says nothing about the order, so paging goes on.
 */
function newestFirst(page: Array<Activity>): boolean {
  return (
    page.length > 1 &&
    page.every(
      (activity, index) =>
        index === 0 || activityTime(page[index - 1]) > activityTime(activity),
    )
  );
}

/** Last campaign/ad-set/ad edit from Meta Ads Manager activities (not insights). */
export async function fetchLastMetaCampaignActivity(
  token: string | null,
  adAccountId: string | null,
  fetchImpl: Fetch = fetch,
): Promise<LastMetaActivity> {
  if (!adAccountId) {
    return empty("ad_account_not_connected");
  }
  if (!token) {
    return empty("meta_token_unavailable");
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIME_BUDGET_MS);
  const account = String(adAccountId).replace(/^act_/, "");
  const params = new URLSearchParams({
    fields:
      "event_time,date_time_in_timezone,event_type,translated_event_type,actor_name,object_id,object_name,object_type",
    add_children: "true",
    since: String(Math.floor((Date.now() - 30 * 86400000) / 1000)),
    limit: "100",
    access_token: token,
  });
  let url: string | null =
    `https://graph.facebook.com/v21.0/act_${account}/activities?${params}`;
  let latest: Activity | null = null;
  // True only when the log was read to its end, so "no change" is a real answer.
  let complete = false;
  try {
    for (let page = 0; url && page < MAX_PAGES; page++) {
      const response = await fetchImpl(url, { signal: controller.signal });
      const payload = await response.json();
      if (!response.ok || payload?.error || !Array.isArray(payload?.data)) {
        break;
      }
      const entries = payload.data as Array<Activity>;
      for (const activity of entries.filter(isAdObject)) {
        if (!latest || activityTime(activity) > activityTime(latest)) {
          latest = activity;
        }
      }
      if (latest && newestFirst(entries)) {
        break;
      }
      url =
        typeof payload?.paging?.next === "string" ? payload.paging.next : null;
      complete = !url;
    }
  } catch {
    // A timeout or a failed later page keeps what the earlier pages found.
  } finally {
    clearTimeout(timer);
  }
  if (!latest) {
    return empty(
      complete ? "no_campaign_change_in_30d" : "meta_api_unavailable",
    );
  }
  return {
    at: latest.event_time || latest.date_time_in_timezone || null,
    type: latest.translated_event_type || latest.event_type || null,
    actor: latest.actor_name || null,
    object: latest.object_name || latest.object_id || null,
    availability: "available",
    fetched_at: new Date().toISOString(),
  };
}
