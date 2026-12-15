import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useSignatureSourceDocuments(
  tenantId: string | null | undefined,
) {
  return useQuery({
    queryKey: ["signature-source-documents", tenantId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("signature_documents")
        .select(
          "id, title, template_name, is_template, status, created_at, file_url",
        )
        .eq("tenant_id", tenantId!)
        .eq("status", "draft")
        .not("file_url", "is", null)
        .order("created_at", { ascending: false });
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!tenantId,
  });
}

export function useLeadSignatureDocuments(
  tenantId: string | null | undefined,
  leadId: string,
) {
  return useQuery({
    queryKey: ["lead-signature-documents", tenantId, leadId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("signature_documents")
        .select(
          `
          id, title, status, created_at, signed_file_url, saved_to_entity_at,
          signature_recipients(name, email, sign_token, status)
        `,
        )
        .eq("tenant_id", tenantId!)
        .eq("lead_id", leadId)
        .eq("is_template", false)
        .order("created_at", { ascending: false });
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!tenantId && !!leadId,
  });
}

export type LeadSignatureDocument = NonNullable<
  ReturnType<typeof useLeadSignatureDocuments>["data"]
>[number];
