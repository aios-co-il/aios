const MAKE_API_REGIONS: Record<string, string> = {
  eu1: "https://eu1.make.com/api/v2",
  eu2: "https://eu2.make.com/api/v2",
  us1: "https://us1.make.com/api/v2",
  us2: "https://us2.make.com/api/v2",
};

/** One Make API call in the region (eu2 by default); throws on non-2xx. */
export async function makeAPICall(
  apiToken: string,
  region: string,
  endpoint: string,
  method = "GET",
  body?: unknown,
) {
  const baseUrl = MAKE_API_REGIONS[region] || MAKE_API_REGIONS.eu2;
  const options: RequestInit = {
    method,
    headers: {
      Authorization: `Token ${apiToken}`,
      "Content-Type": "application/json",
    },
  };
  if (body && method !== "GET") {
    options.body = JSON.stringify(body);
  }
  const res = await fetch(`${baseUrl}${endpoint}`, options);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Make API ${res.status}: ${text.slice(0, 300)}`);
  }
  return res.json();
}
