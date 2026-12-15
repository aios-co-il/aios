import { patchBlueprint, type ScenarioRun } from "./blueprint.ts";
import { makeAPICall } from "./make-api.ts";

/** A Make connection: its API token and region. */
export type MakeAccount = { apiToken: string; region: string };

/**
 * Reads the scenario's blueprint, patches it for this run, saves it and
 * runs the scenario.
 */
export async function patchAndRunScenario(
  account: MakeAccount,
  scenarioId: string,
  run: ScenarioRun,
) {
  const { apiToken, region } = account;
  let bp = await makeAPICall(
    apiToken,
    region,
    `/scenarios/${scenarioId}/blueprint`,
  );
  if (bp.response?.blueprint) {
    bp = bp.response.blueprint;
  } else if (bp.blueprint) {
    bp = bp.blueprint;
  }
  delete bp.code;
  delete bp.response;
  if (bp.flow && Array.isArray(bp.flow)) {
    patchBlueprint(bp.flow, run);
  }
  await makeAPICall(apiToken, region, `/scenarios/${scenarioId}`, "PATCH", {
    blueprint: JSON.stringify(bp),
  });
  return await makeAPICall(
    apiToken,
    region,
    `/scenarios/${scenarioId}/run`,
    "POST",
    {},
  );
}
