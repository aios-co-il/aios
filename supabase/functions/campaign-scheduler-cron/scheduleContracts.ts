import type { Tables } from "../_shared/database.types.ts";

type Schedule = Tables<"campaign_schedules">;

export type SchedulePayload = Pick<Schedule, "tenant_id" | "action"> & {
  confirmed: true;
  entity_id?: string;
  campaign_id?: string;
  customer_id?: string;
};

export type ScheduleResult = Pick<Schedule, "id" | "action" | "entity_id"> & {
  ok: boolean;
};
