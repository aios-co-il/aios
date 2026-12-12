// activate_scenario: switch the scenario to on-demand scheduling, then start it.
import { MakeApiError, makeAPICall } from "../make-client.ts";
import type { ActionInput, ActionOutcome } from "../request.ts";

/** Starts the scenario; Make's IM306 ("already running") counts as success. */
export async function activateScenario({
  fields,
  account,
}: ActionInput): Promise<ActionOutcome> {
  const { scenario_id } = fields;
  if (!scenario_id) {
    return { error: "Scenario ID is required" };
  }
  const { apiToken, region } = account;
  try {
    // On-demand scheduling needs no interval, which avoids IM008 Invalid interval.
    await makeAPICall(apiToken, region, `/scenarios/${scenario_id}`, "PATCH", {
      scheduling: JSON.stringify({ type: "on-demand" }),
    });

    const activateResult = await makeAPICall(
      apiToken,
      region,
      `/scenarios/${scenario_id}/start`,
      "POST",
    );
    return {
      result: {
        success: true,
        message: "Scenario activated successfully",
        ...activateResult,
      },
    };
  } catch (activateError) {
    if (activateError instanceof MakeApiError) {
      if (isAlreadyRunning(activateError)) {
        return {
          result: {
            success: true,
            message: "Scenario is already running",
            already_running: true,
          },
        };
      }
      throw activateError;
    }
    throw new Error(`Failed to activate scenario: ${activateError}`);
  }
}

/** Whether Make answered IM306, "Scenario is already running". */
function isAlreadyRunning(error: MakeApiError): boolean {
  return (
    error.parsedBody?.code === "IM306" ||
    (typeof error.rawBody === "string" && error.rawBody.includes("IM306"))
  );
}
