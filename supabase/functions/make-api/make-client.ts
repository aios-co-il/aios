// Calls to the Make.com API in the account's region.

// Make.com API base URLs per region
const MAKE_API_REGIONS: Record<string, string> = {
  eu1: "https://eu1.make.com/api/v2",
  eu2: "https://eu2.make.com/api/v2",
  us1: "https://us1.make.com/api/v2",
  us2: "https://us2.make.com/api/v2",
};

/** A non-2xx answer from Make.com, with its raw and parsed body. */
export class MakeApiError extends Error {
  status: number;
  rawBody: string;
  parsedBody: any;

  constructor(status: number, rawBody: string, parsedBody: any) {
    const messageFromBody =
      parsedBody?.message ||
      parsedBody?.detail ||
      (typeof parsedBody === "string" ? parsedBody : "");
    super(`Make API error: ${status} - ${messageFromBody || rawBody}`);
    this.name = "MakeApiError";
    this.status = status;
    this.rawBody = rawBody;
    this.parsedBody = parsedBody;
  }
}

/** The API base URL of the region; an unknown region uses eu1. */
export function makeBaseUrl(region: string): string {
  return MAKE_API_REGIONS[region] || MAKE_API_REGIONS.eu1;
}

/** Calls one Make.com endpoint and returns its JSON; throws MakeApiError on a non-2xx answer. */
export async function makeAPICall(
  apiToken: string,
  region: string,
  endpoint: string,
  method: string = "GET",
  body?: Record<string, unknown>,
) {
  const url = `${makeBaseUrl(region)}${endpoint}`;

  const headers: Record<string, string> = {
    Authorization: `Token ${apiToken}`,
    "Content-Type": "application/json",
  };

  const options: RequestInit = {
    method,
    headers,
  };

  if (body && (method === "POST" || method === "PUT" || method === "PATCH")) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(url, options);

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`Make API error: ${response.status} - ${errorText}`);
    let parsed: any = null;
    try {
      parsed = JSON.parse(errorText);
    } catch {
      parsed = null;
    }
    throw new MakeApiError(response.status, errorText, parsed);
  }

  return response.json();
}
