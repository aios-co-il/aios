import { asUuidOrNull } from "../../../_shared/uuid.ts";

export type CreateArgs = {
  client_id: string;
  table_id: string;
  frequency: "weekly" | "monthly";
  day_of_week?: number;
  day_of_month?: number;
  send_time?: string;
  whatsapp_group_id?: string;
  message?: string;
  enabled?: boolean;
};

const SEND_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export type ScheduleInput = {
  clientId: string;
  tableId: string;
  groupId: string | null;
  frequency: "weekly" | "monthly";
  dayOfWeek: number;
  dayOfMonth: number;
  sendTime: string;
  message: string | null;
  enabled: boolean;
};

/** The arguments as the row stores them, or what is wrong with them. */
export function scheduleInput(
  args: CreateArgs,
): ScheduleInput | { error: string } {
  const clientId = asUuidOrNull(args.client_id);
  const tableId = asUuidOrNull(args.table_id);
  if (!clientId || !tableId) {
    return { error: "client_id ו-table_id חייבים להיות מזהים תקינים" };
  }
  const groupId = args.whatsapp_group_id
    ? asUuidOrNull(args.whatsapp_group_id)
    : null;
  if (args.whatsapp_group_id && !groupId) {
    return { error: "whatsapp_group_id לא תקין: id מ-list_wa_groups" };
  }
  if (args.frequency !== "weekly" && args.frequency !== "monthly") {
    return { error: "frequency הוא weekly או monthly" };
  }
  const dayOfWeek = args.day_of_week ?? 0;
  const dayOfMonth = args.day_of_month ?? 1;
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
    return { error: "day_of_week הוא 0 עד 6" };
  }
  if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 28) {
    return { error: "day_of_month הוא 1 עד 28" };
  }
  const sendTime = args.send_time?.trim() || "09:00";
  if (!SEND_TIME.test(sendTime)) {
    return { error: "send_time בפורמט HH:MM" };
  }

  return {
    clientId,
    tableId,
    groupId,
    frequency: args.frequency,
    dayOfWeek,
    dayOfMonth,
    sendTime,
    message: args.message?.trim() || null,
    enabled: args.enabled ?? true,
  };
}
