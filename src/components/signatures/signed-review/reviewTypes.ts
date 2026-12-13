export interface Signer {
  id: string;
  name: string;
  email: string;
  status: string;
  signed_at?: string | null;
}

export interface SignedDoc {
  id: string;
  title: string;
  content?: string | null;
  file_url?: string | null;
  signed_file_url?: string | null;
  lead_id?: string | null;
  client_id?: string | null;
  tenant_id?: string;
}
