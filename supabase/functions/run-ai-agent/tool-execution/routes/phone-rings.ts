import { bindToolRoute, type ToolRoute } from "../route.ts";
import { executeCancelPhoneRing } from "../../executors/cancel-phone-ring.ts";
import { executeListPhoneRings } from "../../executors/list-phone-rings.ts";
import { executeRingBeforeMeetings } from "../../executors/ring-before-meetings.ts";
import { executeRingPhoneReminder } from "../../executors/ring-phone-reminder.ts";

export const phoneRingRoutes: Record<string, ToolRoute> = {
  ring_phone_reminder: bindToolRoute(executeRingPhoneReminder),
  ring_before_meetings: bindToolRoute(executeRingBeforeMeetings),
  list_phone_rings: bindToolRoute(executeListPhoneRings),
  cancel_phone_ring: bindToolRoute(executeCancelPhoneRing),
};
