// clone_scenario: copy a template scenario for one report table, pointed at
// the table's webhook, connection and customer, then start the copy.
import {
  ensureDailyCampaignRows,
  googleAdsModuleId,
  metricsFor,
  setConnection,
  setCustomer,
  unwrapBlueprint,
  webhookBody,
} from "../blueprint/edit.ts";
import { isGoogleAdsModule, isHttpModule } from "../blueprint/modules.ts";
import { makeAPICall } from "../make-client.ts";
import type {
  ActionInput,
  ActionOutcome,
  MakeAccount,
  RequestFields,
} from "../request.ts";
import { setTableInData, setWebhookSecret } from "./clone-http.ts";

/** The new scenario's id, or a reported failure. */
export async function cloneScenario({
  fields,
  account,
}: ActionInput): Promise<ActionOutcome> {
  const { template_scenario_id, webhook_url, table_id } = fields;
  if (!template_scenario_id) {
    return { error: "Template Scenario ID is required" };
  }
  if (!webhook_url) {
    return { error: "Webhook URL is required" };
  }
  if (!table_id) {
    return { error: "Table ID is required" };
  }

  try {
    return { result: await clone(fields, account, table_id) };
  } catch (cloneError) {
    console.error("Failed to clone scenario:", cloneError);
    return {
      result: {
        success: false,
        error:
          cloneError instanceof Error ? cloneError.message : String(cloneError),
        message: "לא ניתן לשכפל את ה-Template Scenario",
      },
    };
  }
}

/** Reads the template, edits its blueprint, creates the copy and starts it. */
async function clone(
  fields: RequestFields,
  account: MakeAccount,
  table_id: string,
) {
  const { apiToken, region, teamId } = account;
  const template = fields.template_scenario_id;
  // The template's details are read first, as before; only its blueprint is used.
  await makeAPICall(apiToken, region, `/scenarios/${template}`);
  const blueprintData = unwrapBlueprint(
    await makeAPICall(apiToken, region, `/scenarios/${template}/blueprint`),
  );
  if (blueprintData.flow && Array.isArray(blueprintData.flow)) {
    for (const module of blueprintData.flow) {
      editModule(module, blueprintData.flow, fields, table_id);
    }
  }

  const newScenarioName =
    fields.scenario_name || `חיבור לגוגל - ${table_id.slice(0, 8)}`;
  // Make shows the blueprint's own name.
  blueprintData.name = newScenarioName;

  const createResult = await makeAPICall(
    apiToken,
    region,
    `/scenarios`,
    "POST",
    {
      name: newScenarioName,
      teamId: parseInt(teamId || "0"),
      // On-demand, so the API can run it without an interval.
      scheduling: JSON.stringify({ type: "on-demand" }),
      blueprint: JSON.stringify(blueprintData),
    },
  );
  const newScenarioId = createResult.scenario?.id || createResult.id;
  if (newScenarioId) {
    await startQuietly(account, newScenarioId);
  }
  return {
    success: true,
    scenario: createResult,
    scenario_id: newScenarioId,
    message: "Scenario cloned and activated successfully",
  };
}

/** Points a Google Ads module at the customer, and an HTTP module at the webhook. */
function editModule(
  module: any,
  flow: Array<any>,
  fields: RequestFields,
  table_id: string,
) {
  const { connection_id, customer_id, campaign_type, tenant_id } = fields;
  if (module.module && isGoogleAdsModule(module.module)) {
    setConnection(module, connection_id);
    if (customer_id && module.mapper) {
      setCustomer(module.mapper, customer_id);
      module.mapper.metrics = metricsFor(campaign_type);
      ensureDailyCampaignRows(module.mapper);
    }
  }

  if (module.module && isHttpModule(module.module) && module.mapper) {
    module.mapper.url = fields.webhook_url;
    module.mapper.jsonStringBodyContent = webhookBody(googleAdsModuleId(flow), {
      table_id,
      campaign_type,
      tenant_id,
    });
    setTableInData(module.mapper, fields, table_id);
    setWebhookSecret(module.mapper, fields.webhook_secret);
  }
}

/** Starts the new scenario; a failure is only logged, since the copy exists. */
async function startQuietly(account: MakeAccount, scenarioId: unknown) {
  try {
    await makeAPICall(
      account.apiToken,
      account.region,
      `/scenarios/${scenarioId}/start`,
      "POST",
    );
  } catch (activateError) {
    console.warn(
      "Failed to activate scenario (may need manual activation):",
      activateError,
    );
  }
}
