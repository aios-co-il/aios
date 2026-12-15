// Running a Google Ads sync scenario; its rows reach the table by webhook.
import { makeAPICall } from "../make-client.ts";
import type { ActionInput, ActionOutcome } from "../request.ts";

/** Runs the scenario with table_id added to the data; a Make error is thrown. */
export async function runGoogleAdsSync({
  fields,
  account,
}: ActionInput): Promise<ActionOutcome> {
  const { scenario_id, table_id } = fields;
  if (!scenario_id) {
    return { error: "Scenario ID is required" };
  }
  if (!table_id) {
    return { error: "Table ID is required for sync" };
  }

  const runResult = await makeAPICall(
    account.apiToken,
    account.region,
    `/scenarios/${scenario_id}/run`,
    "POST",
    { ...fields.data, table_id },
  );
  return {
    result: {
      success: true,
      execution: runResult,
      message:
        "Scenario triggered successfully. Data will be synced via webhook.",
    },
  };
}

/** Runs the scenario with {data}; a failure is reported, not thrown. */
export async function runAndSyncGoogleAds({
  fields,
  account,
}: ActionInput): Promise<ActionOutcome> {
  if (!fields.scenario_id) {
    return { error: "Scenario ID is required" };
  }

  try {
    const runResult = await makeAPICall(
      account.apiToken,
      account.region,
      `/scenarios/${fields.scenario_id}/run`,
      "POST",
      { data: fields.data || {} },
    );
    return {
      result: {
        success: true,
        execution: runResult,
        execution_id: runResult.executionId || runResult.execution?.id,
        message: "Scenario executed. Data will sync shortly via webhook.",
      },
    };
  } catch (runError) {
    console.error("Failed to run scenario:", runError);
    return {
      result: {
        success: false,
        error: runError instanceof Error ? runError.message : String(runError),
        message: "Failed to run the sync scenario",
      },
    };
  }
}
