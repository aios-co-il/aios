export type CapiEvent = {
  event_name: unknown;
  event_time: number;
  action_source: string;
  user_data: Record<string, Array<string>>;
  event_source_url?: unknown;
  custom_data?: unknown;
};
