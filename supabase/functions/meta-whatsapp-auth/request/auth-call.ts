// One call from a member of the org: the Meta app, the caller and the body.
import type { User } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { DEFAULT_META_GRAPH_VERSION } from "../../_shared/meta-whatsapp.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";

/** The posted fields; each action reads its own. */
export type AuthBody = Record<string, unknown>;

/** AIOS's Meta app, from the function's secrets. */
export type MetaApp = {
  appId: string;
  appSecret: string;
  configurationId: string;
  graphVersion: string;
  /** The app access token, `<app id>|<app secret>`. */
  appToken: string;
};

export type AuthCall = {
  admin: DbClient;
  body: AuthBody;
  action: string;
  tenantId: string;
  user: User;
  superAdmin: boolean;
  app: MetaApp;
};

/** Reads the Meta app's secrets. */
export function metaApp(): MetaApp {
  const appId =
    Deno.env.get("FACEBOOK_APP_ID") ?? Deno.env.get("META_APP_ID") ?? "";
  const appSecret =
    Deno.env.get("META_APP_SECRET") ??
    Deno.env.get("FACEBOOK_APP_SECRET") ??
    "";
  return {
    appId,
    appSecret,
    configurationId: Deno.env.get("META_WHATSAPP_CONFIG_ID") ?? "",
    graphVersion:
      Deno.env.get("META_GRAPH_API_VERSION") ?? DEFAULT_META_GRAPH_VERSION,
    appToken: `${appId}|${appSecret}`,
  };
}

/** The body field as a string, or "" when it is not one. */
export function textField(body: AuthBody, key: string): string {
  const value = body[key];
  return typeof value === "string" ? value : "";
}
