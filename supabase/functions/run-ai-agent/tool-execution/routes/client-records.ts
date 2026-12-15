import { type ToolRoute } from "../route.ts";
import { clientRecordRoute } from "../client-record-route.ts";

export const clientRecordsRoutes: Record<string, ToolRoute> = {
  create_client: clientRecordRoute,
  update_client: clientRecordRoute,
  update_client_status: clientRecordRoute,
};
