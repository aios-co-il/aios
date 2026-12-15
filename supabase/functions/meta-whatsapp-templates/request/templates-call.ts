// One authorized call on a line's WhatsApp message templates.
import type { CloudApiTransport } from "../../_shared/kapso/cloud-api.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Json } from "../../_shared/database.types.ts";

/** The posted fields; each action reads its own. */
export type TemplatesBody = Record<string, unknown>;

export type LineSettings = { [key: string]: Json | undefined };

export type TemplatesCall = {
  admin: DbClient;
  body: TemplatesBody;
  settings: LineSettings;
  transport: CloudApiTransport;
  /** `<transport base>/<waba id>/message_templates`. */
  baseUrl: string;
  /** The line's owner or a super admin. */
  canManage: boolean;
};

/** The line's settings as an object ({} when unset). */
export function settingsObject(settings: Json | null): LineSettings {
  return settings && typeof settings === "object" && !Array.isArray(settings)
    ? settings
    : {};
}
