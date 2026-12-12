// patch_scenario_blueprint: rewrite an existing scenario's blueprint so its
// report reaches the right table and tenant (and, when given, the date range).
import { publicFunctionUrl } from "../../_shared/public-api/url.ts";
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
import { setCustomDates } from "./patch-dates.ts";

/** Whether the HTTP module was patched, or a reported failure. */
export async function patchScenarioBlueprint({
  fields,
  account,
}: ActionInput): Promise<ActionOutcome> {
  const { scenario_id, table_id } = fields;
  if (!scenario_id) {
    return { error: "Scenario ID is required" };
  }
  if (!table_id) {
    return { error: "Table ID is required" };
  }
  const webhookUrl =
    fields.webhook_url || publicFunctionUrl("webhook-google-ads-sync");

  try {
    return { result: await patch(fields, account, table_id, webhookUrl) };
  } catch (patchError) {
    console.error("Failed to patch scenario blueprint:", patchError);
    return {
      result: {
        success: false,
        error:
          patchError instanceof Error ? patchError.message : String(patchError),
        message: "Failed to patch scenario blueprint",
      },
    };
  }
}

/** Reads the blueprint, edits its modules and saves it back. */
async function patch(
  fields: RequestFields,
  account: MakeAccount,
  table_id: string,
  webhookUrl: string,
) {
  const { apiToken, region } = account;
  const path = `/scenarios/${fields.scenario_id}`;
  const blueprintData = unwrapBlueprint(
    await makeAPICall(apiToken, region, `${path}/blueprint`),
  );

  let patchedHttpModule = false;
  if (blueprintData.flow && Array.isArray(blueprintData.flow)) {
    for (const module of blueprintData.flow) {
      if (module.module && isGoogleAdsModule(module.module)) {
        editGoogleAdsModule(module, fields);
      }
      if (module.module && isHttpModule(module.module) && module.mapper) {
        editHttpModule(module.mapper, blueprintData.flow, fields, {
          table_id,
          webhookUrl,
        });
        patchedHttpModule = true;
      }
    }
  }
  if (!patchedHttpModule) {
    console.warn("Could not find HTTP module to patch in blueprint");
  }

  await makeAPICall(apiToken, region, path, "PATCH", {
    blueprint: JSON.stringify(blueprintData),
  });
  return {
    success: true,
    message: "Scenario blueprint patched successfully",
    patched_http_module: patchedHttpModule,
  };
}

/** Connection, customer, metrics by campaign type, daily rows and dates. */
function editGoogleAdsModule(module: any, fields: RequestFields) {
  const { customer_id, campaign_type, start_date, end_date } = fields;
  setConnection(module, fields.connection_id);
  if (customer_id && module.mapper) {
    setCustomer(module.mapper, customer_id);
    if (campaign_type) {
      module.mapper.metrics = metricsFor(campaign_type);
    }
  }
  if (module.mapper) {
    ensureDailyCampaignRows(module.mapper);
  }
  if (start_date && end_date && module.mapper) {
    setCustomDates(module.mapper, start_date, end_date);
  }
}

/** The webhook URL and a body with direct references; the old data body goes. */
function editHttpModule(
  mapper: any,
  flow: Array<any>,
  fields: RequestFields,
  target: { table_id: string; webhookUrl: string },
) {
  const { start_date, end_date } = fields;
  mapper.url = target.webhookUrl;
  const datePart =
    start_date && end_date
      ? `,"start_date":"${start_date}","end_date":"${end_date}"`
      : "";
  mapper.jsonStringBodyContent = webhookBody(
    googleAdsModuleId(flow),
    { ...fields, table_id: target.table_id },
    datePart,
  );
  // Cleared so Make does not send the old body instead.
  if (mapper.data) {
    delete mapper.data;
  }
}
