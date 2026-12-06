/** A carmen_project_routes row, as the server reads it (aios#1624). */
export type ProjectRoute = {
  id: string;
  tenant_id: string;
  owner_user_id: string;
  trigger_word: string;
  aliases: Array<string>;
  label: string;
  description: string | null;
  cloud_session_id: string;
  allowed_phones: Array<string>;
};

/** The columns a ProjectRoute is read with. */
export const PROJECT_ROUTE_COLUMNS =
  "id, tenant_id, owner_user_id, trigger_word, aliases, label, description, cloud_session_id, allowed_phones";
