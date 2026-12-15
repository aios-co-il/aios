/** A report table as the category sync control receives it. */
export interface CategoryTable {
  id: string;
  name: string;
  integration_type: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- free-form integration settings JSON
  integration_settings?: any;
  client_id?: string | null;
  tenant_id?: string | null;
}
