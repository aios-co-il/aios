import type { Db } from "./clients.ts";

/** A JSON body as the write methods read it. */
export type RecordBody = {
  table_id?: string;
  data?: Record<string, unknown>;
  agency_id?: string;
  record_id?: string;
};

/** One authenticated request: the caller, their tenant and the service client. */
export type RecordCall = {
  req: Request;
  userId: string;
  tenantId: string;
  db: Db;
  body: RecordBody;
};
