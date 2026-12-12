import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "./templatesApi";
import type { MetaTemplate } from "./templateTypes";

type Line = { tenantId: string; integrationId: string };

/** Deletes a template from Meta, then reloads the list. */
export function useDeleteTemplate(
  { tenantId, integrationId }: Line,
  onDeleted: () => void,
) {
  return useMutation({
    mutationFn: async (template: MetaTemplate) => {
      const { data, error } = await supabase.functions.invoke(
        "meta-whatsapp-templates",
        {
          body: {
            action: "delete",
            tenant_id: tenantId,
            integration_id: integrationId,
            template_name: template.name,
            template_id: template.id,
          },
        },
      );
      if (error) {
        throw error;
      }
      if (!data?.success) {
        throw new Error(data?.error || "מחיקת התבנית נכשלה");
      }
    },
    onSuccess: () => {
      toast.success("התבנית נמחקה");
      onDeleted();
    },
    onError: (error) => toast.error(friendlyError(error)),
  });
}
