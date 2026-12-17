export type TableSyncResult = {
  tableId: string;
  status: string;
  reason?: string;
  tenantId?: string;
  name?: string;
  httpStatus?: number;
  response?: string;
  error?: string;
};
