// diagnose: reports what Meta knows about the Embedded Signup configuration.
// A configuration that is not a WhatsApp login variation silently degrades
// into a plain Facebook login, which is impossible to tell apart from the
// browser.
import { graphJson, type GraphList } from "../graph/graph-api.ts";
import { messageOf, reply } from "../respond.ts";
import type { AuthCall, MetaApp } from "../request/auth-call.ts";

type Subscription = { object?: string; fields?: Array<{ name?: string }> };

/** The configuration as Meta reads it, and the app's webhook subscriptions. */
export async function diagnoseAction(call: AuthCall): Promise<Response> {
  const { app } = call;
  if (!app.appId || !app.appSecret || !app.configurationId) {
    return reply({ error: "meta_whatsapp_not_configured" }, 503);
  }
  return reply({
    app_id: app.appId,
    configuration_id: app.configurationId,
    graph_version: app.graphVersion,
    configuration: await readConfiguration(app),
    webhook_subscriptions: await readSubscriptions(app),
  });
}

/** Reads the configuration node, then with explicit fields, until one works. */
async function readConfiguration(
  app: MetaApp,
): Promise<Array<Record<string, unknown>>> {
  const checks: Array<Record<string, unknown>> = [];
  const id = app.configurationId;
  for (const path of [id, `${id}?fields=id,name`]) {
    try {
      const data = await graphJson(
        path,
        app.appToken,
        undefined,
        app.graphVersion,
      );
      checks.push({ path, ok: true, data });
      break;
    } catch (error) {
      checks.push({ path, ok: false, error: messageOf(error, "unknown") });
    }
  }
  return checks;
}

/** The objects and fields the app's webhooks subscribe to. */
async function readSubscriptions(
  app: MetaApp,
): Promise<Record<string, unknown>> {
  try {
    const subscribed = await graphJson<GraphList<Subscription>>(
      `${app.appId}/subscriptions`,
      app.appToken,
      undefined,
      app.graphVersion,
    );
    return {
      ok: true,
      objects: (subscribed?.data ?? []).map((entry) => ({
        object: entry?.object,
        fields: (entry?.fields ?? []).map((field) => field?.name),
      })),
    };
  } catch (error) {
    return { ok: false, error: messageOf(error, "unknown") };
  }
}
