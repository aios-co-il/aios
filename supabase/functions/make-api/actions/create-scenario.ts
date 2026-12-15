// create_google_ads_scenario: build a scenario that sends a Google Ads report
// to the table's webhook.
import { reportBlueprint } from "../blueprint/report-blueprint.ts";
import { makeAPICall } from "../make-client.ts";
import type { ActionInput, ActionOutcome } from "../request.ts";

/** The created scenario, or manual setup details when Make refuses it. */
export async function createGoogleAdsScenario({
  fields,
  account,
}: ActionInput): Promise<ActionOutcome> {
  const { connection_id, customer_id, webhook_url, table_id } = fields;
  if (!connection_id) {
    return { error: "Connection ID is required to create scenario" };
  }
  if (!customer_id) {
    return { error: "Customer ID is required to create scenario" };
  }
  if (!webhook_url) {
    return { error: "Webhook URL is required to create scenario" };
  }
  if (!table_id) {
    return { error: "Table ID is required to create scenario" };
  }

  const scenarioBlueprint = reportBlueprint(
    { ...fields, connection_id, customer_id, webhook_url, table_id },
    account,
  );

  try {
    const createResult = await makeAPICall(
      account.apiToken,
      account.region,
      `/scenarios`,
      "POST",
      scenarioBlueprint,
    );
    return {
      result: {
        success: true,
        scenario: createResult,
        scenario_id: createResult.scenario?.id || createResult.id,
        message: "Scenario created successfully",
      },
    };
  } catch (createError) {
    console.error("Failed to create scenario:", createError);
    return {
      result: {
        success: false,
        error:
          createError instanceof Error
            ? createError.message
            : String(createError),
        fallback: true,
        message: "לא ניתן ליצור Scenario אוטומטי. נא להגדיר ידנית ב-Make.com",
        webhook_url: webhook_url,
        table_id: table_id,
        connection_id: connection_id,
        customer_id: customer_id,
      },
    };
  }
}
