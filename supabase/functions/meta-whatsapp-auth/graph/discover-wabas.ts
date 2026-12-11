// Finds the WhatsApp accounts a token can act on when Meta did not scope the
// grant to specific assets. System user tokens in particular come back with
// unscoped permissions and no `me/businesses` edge, so several routes are
// tried and each outcome is recorded for the operator.
import { messageOf, unique } from "../respond.ts";
import { graphJson, type GraphList } from "./graph-api.ts";

export type DiscoveryStep = {
  source: string;
  found?: Array<string>;
  error?: string;
};

const WABA_EDGES = [
  "owned_whatsapp_business_accounts",
  "client_whatsapp_business_accounts",
];

type Discovery = {
  token: string;
  graphVersion: string;
  found: Array<string>;
  steps: Array<DiscoveryStep>;
};

/** The WABAs found through the business id, the user's businesses or the system user. */
export async function discoverWabas(
  token: string,
  graphVersion: string,
  explicitBusinessId: string,
): Promise<{ wabaIds: Array<string>; steps: Array<DiscoveryStep> }> {
  const run: Discovery = { token, graphVersion, found: [], steps: [] };
  if (explicitBusinessId) {
    await readBusiness(run, explicitBusinessId, "business_id");
  }
  if (!run.found.length) {
    await readMyBusinesses(run);
  }
  if (!run.found.length) {
    await readSystemUser(run);
  }
  return { wabaIds: unique(run.found), steps: run.steps };
}

/** The ids on one Graph edge, recorded as a step. */
async function readIds(
  run: Discovery,
  path: string,
  source: string,
): Promise<Array<string>> {
  try {
    const payload = await graphJson<GraphList<{ id?: string }>>(
      path,
      run.token,
      undefined,
      run.graphVersion,
    );
    const ids = (payload?.data ?? [])
      .map((entry) => entry?.id)
      .filter((id): id is string => Boolean(id));
    run.steps.push({ source, found: ids });
    return ids;
  } catch (error) {
    run.steps.push({ source, error: messageOf(error, "unknown error") });
    return [];
  }
}

/** The WABAs a business owns or manages for clients. */
async function readBusiness(
  run: Discovery,
  businessId: string,
  source: string,
) {
  for (const edge of WABA_EDGES) {
    const ids = await readIds(
      run,
      `${businessId}/${edge}?limit=50`,
      `${source}:${edge}`,
    );
    run.found.push(...ids);
  }
}

/** A user token exposes the businesses it belongs to; a system user token does not. */
async function readMyBusinesses(run: Discovery) {
  const ids = await readIds(run, "me/businesses?limit=50", "me/businesses");
  for (const businessId of ids) {
    await readBusiness(run, businessId, `me/businesses/${businessId}`);
  }
}

/** A system user belongs to exactly one business, reachable through its own node. */
async function readSystemUser(run: Discovery) {
  let me: { id?: string };
  try {
    me = await graphJson(
      "me?fields=id,name",
      run.token,
      undefined,
      run.graphVersion,
    );
  } catch (error) {
    run.steps.push({ source: "me", error: messageOf(error, "unknown error") });
    return;
  }
  run.steps.push({ source: "me", found: me?.id ? [String(me.id)] : [] });
  const assigned = await readIds(
    run,
    `${me.id}/assigned_whatsapp_business_accounts?limit=50`,
    "me/assigned_whatsapp_business_accounts",
  );
  run.found.push(...assigned);
  await readBusinessesOf(run, String(me.id));
}

/** The system user's businesses; their steps are recorded before its own. */
async function readBusinessesOf(run: Discovery, meId: string) {
  const source = "me/businesses";
  try {
    const payload = await graphJson<GraphList<{ id?: string }>>(
      `${meId}/businesses?limit=50`,
      run.token,
      undefined,
      run.graphVersion,
    );
    const ids = (payload?.data ?? [])
      .map((entry) => entry?.id)
      .filter((id): id is string => Boolean(id));
    for (const businessId of ids) {
      await readBusiness(run, businessId, `me/${businessId}`);
    }
    run.steps.push({ source, found: ids });
  } catch (error) {
    run.steps.push({ source, error: messageOf(error, "unknown error") });
  }
}
