/** The request body the dashboards and Carmen send. */
export type SnapshotRequest = {
  clientId?: string;
  domain?: string;
  country: string;
  mode?: string;
  protocol?: string;
  projectId?: string | number;
  /** GSC queries to enrich with volume, lower-cased, trimmed and unique. */
  gscKeywords: Array<string>;
  trackedOnly?: boolean;
};

/** The request body read once; missing fields stay undefined. */
export async function readSnapshotRequest(
  req: Request,
): Promise<SnapshotRequest> {
  const body = await req.json().catch(() => ({}));
  const {
    clientId,
    domain,
    country = "il",
    mode,
    protocol,
    projectId,
    gsc_keywords: gscKeywordsRaw,
    tracked_only: trackedOnly,
  } = body as {
    clientId?: string;
    domain?: string;
    country?: string;
    mode?: string;
    protocol?: string;
    projectId?: string | number;
    gsc_keywords?: Array<string>;
    tracked_only?: boolean;
  };

  const gscKeywords: Array<string> = Array.isArray(gscKeywordsRaw)
    ? Array.from(
        new Set(
          gscKeywordsRaw
            .filter((k): k is string => typeof k === "string")
            .map((k) => k.toLowerCase().trim())
            .filter((k) => k.length > 0),
        ),
      )
    : [];

  return {
    clientId,
    domain,
    country,
    mode,
    protocol,
    projectId,
    gscKeywords,
    trackedOnly,
  };
}
