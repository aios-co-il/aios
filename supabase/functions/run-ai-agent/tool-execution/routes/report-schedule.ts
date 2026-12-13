import { bindToolRoute, type ToolRoute } from "../route.ts";
import { executeListReportSchedules } from "../../executors/report-schedules/list.ts";
import { executeSendReportNow } from "../../executors/report-schedules/send-now.ts";
import { executeCreateReportSchedule } from "../../executors/report-schedules/create.ts";
import { executePreviewReportPicture } from "../../executors/report-schedules/preview.ts";

export const reportScheduleRoutes: Record<string, ToolRoute> = {
  list_report_schedules: bindToolRoute(executeListReportSchedules),
  send_report_now: bindToolRoute(executeSendReportNow),
  create_report_schedule: bindToolRoute(executeCreateReportSchedule),
  preview_report_picture: bindToolRoute(executePreviewReportPicture),
};
