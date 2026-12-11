import { supabase } from "@/integrations/supabase/client";
import type {
  MakeConnection,
  MakeCredentials,
  MakeScenario,
} from "./makeTypes";

/** Call the make-api edge function with the account details and throw on a transport error. */
export async function invokeMakeApi(
  action: string,
  { apiToken, teamId, region }: MakeCredentials,
  extra: Record<string, string> = {},
) {
  const { data, error } = await supabase.functions.invoke("make-api", {
    body: {
      action,
      api_token: apiToken,
      team_id: teamId,
      region,
      ...extra,
    },
  });
  if (error) {
    throw error;
  }
  return data;
}

/** List the account's scenarios. */
export async function listMakeScenarios(credentials: MakeCredentials) {
  const data = await invokeMakeApi("list_scenarios", credentials);
  return (data?.scenarios || data) as Array<MakeScenario>;
}

/** List the account's connections. */
export async function listMakeConnections(credentials: MakeCredentials) {
  const data = await invokeMakeApi("list_connections", credentials);
  return (data?.connections || data) as Array<MakeConnection>;
}
