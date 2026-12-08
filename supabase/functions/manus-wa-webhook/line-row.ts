/**
 * The line columns of every chat_messages row this webhook stores. A row of
 * the line's own tenant names its line (integration_id): once one person owns
 * two Manus lines, such as Carmen's org-wide line and a private gateway line
 * of their own phone, a row without it would take the visibility of either.
 * A group row filed under another tenant (a group shared with a client
 * tenant) keeps integration_id empty, so that tenant still reaches it through
 * its own line of the same owner.
 */
type ManusLine = { id: string; tenant_id: string; user_id: string | null };

export type ManusLineColumns = {
  provider: "manus_wa";
  integration_id: string | null;
  connection_user_id: string | null;
};

/** The provider, line and line owner columns for a row of `line` filed under `rowTenantId`. */
export function manusLineColumns(
  line: ManusLine,
  rowTenantId: string,
): ManusLineColumns {
  return {
    provider: "manus_wa",
    integration_id: line.tenant_id === rowTenantId ? line.id : null,
    connection_user_id: line.user_id,
  };
}
