import type { SearchCredentials } from "../credentials.ts";
import { json } from "../responses.ts";

/** action "test": checks the SerpAPI key, else the DataForSEO login. */
export async function testConnection(
  creds: SearchCredentials,
): Promise<Response> {
  const { usingSerpApi, serpApiKey, base64Token } = creds;
  if (usingSerpApi && serpApiKey) {
    const testUrl = `https://serpapi.com/search.json?engine=google&q=test&api_key=${serpApiKey}&num=1`;
    const testResponse = await fetch(testUrl);
    if (!testResponse.ok) {
      return json({ success: false, error: "API key invalid" }, 400);
    }
    return json({ success: true, provider: "serpapi" });
  }

  const testResponse = await fetch(
    "https://api.dataforseo.com/v3/appendix/user_data",
    {
      method: "GET",
      headers: {
        Authorization: `Basic ${base64Token}`,
        "Content-Type": "application/json",
      },
    },
  );
  if (!testResponse.ok) {
    return json({ success: false, error: "Invalid credentials" }, 400);
  }
  const testData = await testResponse.json();
  return json({
    success: testData.status_code === 20000,
    provider: "dataforseo",
    balance: testData.tasks?.[0]?.result?.[0]?.money?.balance,
  });
}
