/** The rows of an Ahrefs answer: its list, the overview metrics as one row, or the answer itself. */
export function apiRecords(apiData: any): Array<any> {
  if (apiData.keywords) {
    return apiData.keywords;
  }
  if (apiData.backlinks) {
    return apiData.backlinks;
  }
  if (apiData.refdomains) {
    return apiData.refdomains;
  }
  if (apiData.metrics) {
    const m = apiData.metrics;
    return [
      {
        domain_rating: m.domain_rating,
        ahrefs_rank: m.ahrefs_rank,
        organic_traffic: m.org_traffic ?? m.organic_traffic,
        organic_keywords: m.org_keywords ?? m.organic_keywords,
        backlinks: m.backlinks,
        referring_domains: m.refdomains ?? m.referring_domains,
        organic_value: m.org_cost ?? m.organic_value,
      },
    ];
  }
  return [apiData];
}
