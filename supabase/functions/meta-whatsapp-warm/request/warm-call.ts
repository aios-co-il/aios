// One authorized call: who asked, for which org and line, and with what.
import type { User } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Json } from "../../_shared/database.types.ts";

/** The posted fields; each action reads its own. */
export type WarmBody = Record<string, unknown>;

/** The meta_whatsapp line the call works on. */
export type WarmLine = {
  id: string;
  tenant_id: string;
  user_id: string | null;
  connection_visibility: string | null;
  settings: Json | null;
  is_active: boolean | null;
  display_name: string | null;
};

export type WarmCall = {
  admin: DbClient;
  body: WarmBody;
  tenantId: string;
  integrationId: string;
  user: User;
  integration: WarmLine;
  /** The line's owner or a super admin: may change the line and campaigns. */
  canManage: boolean;
};

/** The line's settings as an object ({} when unset). */
export function lineSettings(line: WarmLine): Record<string, Json | undefined> {
  const settings = line.settings;
  return settings && typeof settings === "object" && !Array.isArray(settings)
    ? settings
    : {};
}
