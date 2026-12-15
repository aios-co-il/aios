/** One Elementor submission as fetch-elementor-submissions returns it. */
export type Submission = {
  source?: string;
  created_at?: string;
  gad_campaignid?: string;
  form_id?: string | number;
  form_name?: string;
  slug?: string;
  referer?: string | null;
};

/** day -> submissions, per key. */
type DayCounts = Map<string, Map<string, number>>;

/** Submissions counted per day by campaign id, URL slug and form, with form totals. */
export type SubmissionIndex = {
  byCampaignId: DayCounts;
  bySlug: DayCounts;
  byFormId: DayCounts;
  formTotals: Map<string, { total: number; name: string }>;
};

/**
 * Counts real submissions (not tests) per day: (a) by exact gad_campaignid,
 * (b) by URL slug for Google-sourced ones (legacy fallback), (c) by Elementor
 * form_id (the primary mapping key), and (d) totals per form for transparency.
 */
export function indexSubmissions(
  submissions: Array<Submission>,
): SubmissionIndex {
  const index: SubmissionIndex = {
    byCampaignId: new Map(),
    bySlug: new Map(),
    byFormId: new Map(),
    formTotals: new Map(),
  };
  for (const sub of submissions) {
    if (sub.source === "test") {
      continue;
    }
    const day = (sub.created_at || "").slice(0, 10);
    if (!day) {
      continue;
    }
    if (sub.gad_campaignid) {
      countDay(index.byCampaignId, sub.gad_campaignid, day);
    }
    const fid = sub.form_id ? String(sub.form_id) : "";
    if (fid) {
      countDay(index.byFormId, fid, day);
      const cur = index.formTotals.get(fid);
      index.formTotals.set(fid, {
        total: (cur?.total || 0) + 1,
        name: cur?.name || sub.form_name || fid,
      });
    }
    if (sub.source === "google_ads" || sub.source === "google") {
      const slug =
        sub.slug && sub.slug.length > 0 ? sub.slug : extractSlug(sub.referer);
      if (slug) {
        countDay(index.bySlug, slug, day);
      }
    }
  }
  return index;
}

/** Adds one submission on `day` under `key`. */
function countDay(counts: DayCounts, key: string, day: string): void {
  const dm = counts.get(key) ?? new Map<string, number>();
  dm.set(day, (dm.get(day) || 0) + 1);
  counts.set(key, dm);
}

/** The first path segment of the referer, lowercased (the landing page slug). */
function extractSlug(referer: string | null | undefined): string {
  if (!referer) {
    return "";
  }
  try {
    const u = new URL(referer);
    const seg = u.pathname.split("/").filter(Boolean)[0] || "";
    return decodeURIComponent(seg).toLowerCase();
  } catch {
    return "";
  }
}

/** Hebrew-aware normalization for fuzzy campaign name ↔ slug matching. */
export function normalizeForMatch(s: string): string {
  return (s || "")
    .toLowerCase()
    .replace(/[-_]/g, " ")
    .replace(/[^֐-׿\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The words of `s` longer than one character, for overlap matching. */
export function matchTokens(s: string): Array<string> {
  return normalizeForMatch(s)
    .split(" ")
    .filter((t) => t.length > 1);
}
