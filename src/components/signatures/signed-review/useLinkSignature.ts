import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** Links the signed document to one lead or client (clearing the other). */
export function useLinkSignature(
  docId: string,
  tenantId: string | null | undefined,
  onLinked: () => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (target: { kind: "lead" | "client"; id: string }) => {
      const patch =
        target.kind === "lead"
          ? { lead_id: target.id, client_id: null }
          : { client_id: target.id, lead_id: null };
      const { error } = await supabase
        .from("signature_documents")
        .update(patch)
        .eq("id", docId);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("המסמך שויך");
      queryClient.invalidateQueries({
        queryKey: ["signature-documents", tenantId],
      });
      queryClient.invalidateQueries({
        queryKey: ["signature-document", docId],
      });
      onLinked();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}
