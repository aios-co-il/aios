import { fetchUserData, userDataOf } from "../dataforseo.ts";
import type { Db } from "../db.ts";
import { json } from "../responses.ts";

/** Saves the DataForSEO settings on the tenant's row (or creates it) and turns off the old SerpApi row. */
async function saveConnection(
  db: Db,
  tenantId: string,
  userId: string,
  settingsData: Record<string, unknown>,
): Promise<void> {
  const { data: existing } = await db
    .from("tenant_integrations")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "dataforseo")
    .single();
  if (existing) {
    await db
      .from("tenant_integrations")
      .update({
        settings: settingsData,
        is_active: true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
  } else {
    await db.from("tenant_integrations").insert({
      tenant_id: tenantId,
      user_id: userId,
      integration_type: "dataforseo",
      settings: settingsData,
      is_active: true,
    });
  }
  await db
    .from("tenant_integrations")
    .update({ is_active: false })
    .eq("tenant_id", tenantId)
    .eq("integration_type", "serpapi");
}

/** action=connect: tests the DataForSEO email and password, then stores them for the tenant. */
export async function connectAction(
  req: Request,
  db: Db,
  tenantId: string,
  userId: string,
): Promise<Response> {
  const { email, password } = await req.json();
  if (!email || !password) {
    return json({ error: "Email and password are required" }, 400);
  }

  const testResponse = await fetchUserData(email, password);
  if (!testResponse.ok) {
    const errorData = await testResponse.json();
    return json(
      { error: errorData.status_message || "Invalid credentials" },
      400,
    );
  }
  const testData = await testResponse.json();
  if (testData.status_code !== 20000) {
    return json({ error: testData.status_message || "API Error" }, 400);
  }

  const userData = userDataOf(testData);
  await saveConnection(db, tenantId, userId, {
    email,
    password,
    balance: userData?.money?.balance,
    currency: userData?.money?.currency,
    login: userData?.login,
    timezone: userData?.timezone,
  });
  return json({
    success: true,
    login: userData?.login,
    balance: userData?.money?.balance,
    currency: userData?.money?.currency,
  });
}
