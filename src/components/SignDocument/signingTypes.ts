import type { SignaturePosition } from "@/components/signatures/SignatureFieldPlacer";

export interface SigningRecipient {
  id: string;
  name: string;
  status: string;
  sign_order: number;
  signature_position: SignaturePosition | null;
  field_values: Record<string, string> | null;
  business_stamp?: { name?: string | null; company_id?: string | null };
  signature_documents: {
    title: string;
    status: string;
    file_url: string | null;
    content: string | null;
    document_type: string;
    document_fields: unknown;
  };
}

export type SigningOutcome = "signed" | "declined" | null;

export const LEGACY_SIGNATURE = "__signature";
export const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
