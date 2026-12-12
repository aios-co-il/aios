import type { Caller } from "../caller.ts";
import { json } from "../responses.ts";
import { ahrefsGet, todayIso } from "./ahrefs-api.ts";

/** Saves the caller's Ahrefs integration as active with the test answer. */
async function saveIntegration(c: Caller, testResult: unknown): Promise<void> {
  const { supabase, tenantId, userId } = c;
  const { data: existingIntegration } = await supabase
    .from("tenant_integrations")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "ahrefs")
    .eq("user_id", userId)
    .maybeSingle();
  const integrationData = {
    tenant_id: tenantId,
    user_id: userId,
    integration_type: "ahrefs",
    is_active: true,
    settings: {
      connected_at: new Date().toISOString(),
      test_result: testResult,
      api_key_configured: true,
    },
  };
  if (existingIntegration) {
    await supabase
      .from("tenant_integrations")
      .update(integrationData)
      .eq("id", existingIntegration.id);
  } else {
    await supabase.from("tenant_integrations").insert(integrationData);
  }
}

/**
 * "test" and "connect": checks the platform key with a domain-rating request
 * and, when it works, marks the caller's integration connected.
 */
export async function connectAhrefs(
  c: Caller,
  apiKey: string,
): Promise<Response> {
  const testUrl = new URL(
    "https://api.ahrefs.com/v3/site-explorer/domain-rating",
  );
  testUrl.searchParams.set("target", "ahrefs.com");
  testUrl.searchParams.set("date", todayIso());
  const testResponse = await ahrefsGet(testUrl, apiKey);
  if (!testResponse.ok) {
    const errorText = await testResponse.text();
    console.error("Ahrefs API test failed:", errorText);
    return json(
      {
        error: "Invalid API key or insufficient permissions",
        details: errorText,
      },
      400,
    );
  }
  const testResult = await testResponse.json();
  await saveIntegration(c, testResult);
  return json({
    success: true,
    test_result: testResult,
    message: "Ahrefs connected successfully",
  });
}
