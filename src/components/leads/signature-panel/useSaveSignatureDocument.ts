import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { sanitizeFileName } from "@/lib/sanitizeFileName";
import { insertSignatureDocument } from "@/lib/insertSignatureDocument";
import { signatureDocumentStoragePath } from "@/lib/resolveSignatureDocumentUrl";

interface SaveSignatureDocumentInput {
  tenantId: string | null | undefined;
  userId: string | null | undefined;
  uploadFile: File | null;
  newDocTitle: string;
  onSaved: (docId: string) => void;
}

/** Uploads the chosen file and saves it as a draft template of the tenant. */
export function useSaveSignatureDocument({
  tenantId,
  userId,
  uploadFile,
  newDocTitle,
  onSaved,
}: SaveSignatureDocumentInput) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!tenantId || !userId) {
        throw new Error("חסר משתמש או דייר");
      }
      if (!uploadFile) {
        throw new Error("בחר קובץ להעלאה");
      }
      if (!newDocTitle.trim()) {
        throw new Error("הזן שם למסמך");
      }

      const safeName = sanitizeFileName(uploadFile.name);
      const filePath = signatureDocumentStoragePath(tenantId, safeName);
      const { error: uploadError } = await supabase.storage
        .from("signature-documents")
        .upload(filePath, uploadFile);
      if (uploadError) {
        throw uploadError;
      }

      const doc = await insertSignatureDocument({
        tenant_id: tenantId,
        title: newDocTitle.trim(),
        file_url: filePath,
        document_type: "uploaded",
        status: "draft",
        created_by: userId,
        is_template: true,
        template_name: newDocTitle.trim(),
      });
      return doc.id;
    },
    onSuccess: (docId) => {
      onSaved(docId);
      queryClient.invalidateQueries({
        queryKey: ["signature-templates", tenantId],
      });
      toast.success("המסמך נשמר — בחר אותו ושלח לחתימה");
    },
    onError: (err: Error) => toast.error(err.message || "שגיאה בשמירה"),
  });
}
