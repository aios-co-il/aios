export type WorkspaceIntegration = {
  name: string;
  type: string;
  icon_url: string | null;
  categories: Array<string>;
};

export type PendingConnection = {
  category: string;
  integration_type: string;
  tenant_id: string;
  flow_uid: string;
};
