/** Match crm_tables.client_id and legacy integration_settings.clientId. */
export function applyClientIdFilter<Q extends { or(filter: string): Q }>(
  query: Q,
  clientIdFilter: string,
): Q {
  return query.or(
    `client_id.eq.${clientIdFilter},integration_settings->>clientId.eq.${clientIdFilter}`,
  );
}

/** Whether the table belongs to the client by column or by legacy settings. */
export function tableMatchesClientFilter(
  table: { client_id?: unknown; integration_settings?: unknown } | null,
  clientIdFilter: string,
): boolean {
  if (!clientIdFilter) {
    return true;
  }
  const settings = (table?.integration_settings || {}) as Record<
    string,
    unknown
  >;
  const settingsClientId = settings.clientId ?? settings.client_id;
  return (
    table?.client_id === clientIdFilter || settingsClientId === clientIdFilter
  );
}
