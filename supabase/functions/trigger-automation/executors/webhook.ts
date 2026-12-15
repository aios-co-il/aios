// Execute webhook action
export async function executeWebhook(config: any, data: any) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(config.headers || {}),
  };

  // Send data as flat JSON object with individual fields
  // This makes it easy to map fields in Make.com
  const bodyData = JSON.stringify(data);

  const response = await fetch(config.url, {
    method: config.method || "POST",
    headers: headers,
    body: bodyData,
  });

  const responseText = await response.text();

  return {
    status: response.status,
    statusText: response.statusText,
    body: responseText,
  };
}
