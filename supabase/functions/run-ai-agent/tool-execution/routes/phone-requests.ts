import { bindToolRoute, type ToolRoute } from "../route.ts";
import { executeRunOnPhone } from "../../executors/run-on-phone.ts";

export const phoneRequestRoutes: Record<string, ToolRoute> = {
  run_on_phone: bindToolRoute(executeRunOnPhone),
};
