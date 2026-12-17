export type FacebookIntegration = {
  id: string;
  api_key: string | null;
  settings: unknown;
  shared_from_integration_id: string | null;
  user_id: string | null;
  connection_visibility: string | null;
  tenant_id: string;
};
