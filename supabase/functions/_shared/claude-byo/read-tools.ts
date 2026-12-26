/** The read-only Carmen tools the AIOS × Claude connector offers; a new one must read through its guarded client. */
export const BYO_READ_TOOLS: ReadonlySet<string> = new Set([
  "list_leads",
  "list_clients",
  "get_client_info",
  "list_tasks",
  "search_tasks",
  "get_dashboard_stats",
  "get_latest_campaign_pulse",
  "list_updates",
  "search_entities",
  "get_recent_inbound_messages",
]);
