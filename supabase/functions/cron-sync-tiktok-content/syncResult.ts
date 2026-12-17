/** A report table's result, with the provider response fields the cron reports. */
export type TikTokSyncResult = {
  table_id: string;
  name: string;
  ok: boolean;
  records_synced?: number;
  error?: unknown;
};
