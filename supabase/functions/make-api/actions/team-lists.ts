// Team-wide lists: connections and scenarios, all or only Google Ads ones.
// Each asks for the account's team first and, when Make answers 403 for that
// team, falls back to the token's default scope.
import { isGoogleAdsConnection } from "../blueprint/modules.ts";
import { MakeApiError, makeAPICall } from "../make-client.ts";
import type { ActionInput, ActionOutcome, MakeAccount } from "../request.ts";

/** The team's connections, or the default scope's with a warning. */
export async function listConnections({
  account,
}: ActionInput): Promise<ActionOutcome> {
  return { result: await teamListOrWarn(account, "connections") };
}

/** The team's scenarios, or the default scope's with a warning. */
export async function listScenarios({
  account,
}: ActionInput): Promise<ActionOutcome> {
  return { result: await teamListOrWarn(account, "scenarios") };
}

/** The connections that look like Google Ads ones. */
export async function listGoogleAdsConnections({
  account,
}: ActionInput): Promise<ActionOutcome> {
  const { list: allConnections, fallback } = await teamScoped(
    account,
    "connections",
  );
  const googleAdsConnections = (
    allConnections.connections ||
    allConnections ||
    []
  ).filter((conn: any) => isGoogleAdsConnection(conn));

  return {
    result: {
      connections: googleAdsConnections,
      total: googleAdsConnections.length,
      fallback_used: fallback,
    },
  };
}

/** All scenarios; the frontend filters the Google Ads ones. */
export async function listGoogleAdsScenarios({
  account,
}: ActionInput): Promise<ActionOutcome> {
  const { list } = await teamScoped(account, "scenarios");
  return { result: list };
}

/** The team's list, or the default scope's marked with a warning. */
async function teamListOrWarn(
  account: MakeAccount,
  kind: "connections" | "scenarios",
) {
  const { list, fallback } = await teamScoped(account, kind);
  if (!fallback) {
    return list;
  }
  return {
    ...list,
    warning: `Team ID ${account.teamId} not accessible. Returned ${kind} from default scope instead.`,
    fallback_used: true,
  };
}

/** The list for the team (Make takes teamId as a query parameter), else the default scope's on a 403. */
async function teamScoped(
  account: MakeAccount,
  kind: "connections" | "scenarios",
): Promise<{ list: any; fallback: boolean }> {
  const { apiToken, region, teamId } = account;
  try {
    const list = await makeAPICall(
      apiToken,
      region,
      `/${kind}?teamId=${teamId}`,
    );
    return { list, fallback: false };
  } catch (e) {
    if (e instanceof MakeApiError && e.status === 403) {
      return {
        list: await makeAPICall(apiToken, region, `/${kind}`),
        fallback: true,
      };
    }
    throw e;
  }
}
