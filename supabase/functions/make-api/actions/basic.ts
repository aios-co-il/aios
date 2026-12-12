// Single-call actions: test the token, read a connection, run a scenario,
// read a scenario's blueprint.
import { makeAPICall } from "../make-client.ts";
import type { ActionInput, ActionOutcome } from "../request.ts";

/** Fetches the token's user; a failure is reported, not thrown. */
export async function testConnection({
  account,
}: ActionInput): Promise<ActionOutcome> {
  // Test connection by fetching user info
  try {
    const user = await makeAPICall(
      account.apiToken,
      account.region,
      "/users/me",
    );
    return { result: { success: true, user } };
  } catch (err) {
    return {
      result: {
        success: false,
        error: err instanceof Error ? err.message : String(err),
      },
    };
  }
}

/** One connection's details. */
export async function getConnectionDetails({
  fields,
  account,
}: ActionInput): Promise<ActionOutcome> {
  if (!fields.connection_id) {
    return { error: "Connection ID is required" };
  }
  const details = await makeAPICall(
    account.apiToken,
    account.region,
    `/connections/${fields.connection_id}`,
  );
  return { result: details };
}

/** Runs a scenario with the request's data. */
export async function runScenario({
  fields,
  account,
}: ActionInput): Promise<ActionOutcome> {
  if (!fields.scenario_id) {
    return { error: "Scenario ID is required" };
  }
  const runResult = await makeAPICall(
    account.apiToken,
    account.region,
    `/scenarios/${fields.scenario_id}/run`,
    "POST",
    fields.data,
  );
  return { result: runResult };
}

/** A scenario's blueprint, for cloning; a failure is reported, not thrown. */
export async function getScenarioBlueprint({
  fields,
  account,
}: ActionInput): Promise<ActionOutcome> {
  if (!fields.scenario_id) {
    return { error: "Scenario ID is required" };
  }

  try {
    const blueprint = await makeAPICall(
      account.apiToken,
      account.region,
      `/scenarios/${fields.scenario_id}/blueprint`,
    );
    return { result: { success: true, blueprint: blueprint } };
  } catch (blueprintError) {
    console.error("Failed to get blueprint:", blueprintError);
    return {
      result: {
        success: false,
        error:
          blueprintError instanceof Error
            ? blueprintError.message
            : String(blueprintError),
      },
    };
  }
}
