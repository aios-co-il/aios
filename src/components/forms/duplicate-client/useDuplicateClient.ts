/* eslint-disable @typescript-eslint/no-explicit-any -- edge-function errors */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

/** What to copy besides the client's own fields. */
export type DuplicateOptions = {
  includeContacts: boolean;
  includeTeam: boolean;
  includeCredentials: boolean;
};

/** The success toast, naming what else was copied. */
export function duplicatedMessage(stats?: Record<string, number>): string {
  const parts: Array<string> = [];
  if (stats?.contacts) {
    parts.push(`${stats.contacts} אנשי קשר`);
  }
  if (stats?.team) {
    parts.push(`${stats.team} חברי צוות`);
  }
  if (stats?.credentials) {
    parts.push(`${stats.credentials} אישורי גישה`);
  }
  return parts.length
    ? `הלקוח שוכפל בהצלחה (כולל ${parts.join(", ")})`
    : "הלקוח שוכפל בהצלחה";
}

/** Copies the client through the duplicate-client edge function. */
export function useDuplicateClient({
  client,
  newName,
  options,
  tenantId,
  onOpenChange,
  onDuplicated,
}: {
  client: { id: string; name: string } | null;
  newName: string;
  options: DuplicateOptions;
  tenantId: string | null | undefined;
  onOpenChange: (open: boolean) => void;
  onDuplicated?: (newClientId: string) => void;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!client) {
        throw new Error("missing client");
      }
      const { data, error } = await supabase.functions.invoke(
        "duplicate-client",
        {
          body: {
            clientId: client.id,
            newName: newName.trim(),
            includeContacts: options.includeContacts,
            includeTeam: options.includeTeam,
            includeCredentials: options.includeCredentials,
          },
        },
      );
      if (error) {
        throw error;
      }
      if (data?.error) {
        throw new Error(data.error);
      }
      return data as { newClientId: string; stats: Record<string, number> };
    },
    onSuccess: (data) => {
      toast.success(duplicatedMessage(data.stats));
      queryClient.invalidateQueries({ queryKey: ["clients", tenantId] });
      onOpenChange(false);
      onDuplicated?.(data.newClientId);
    },
    onError: (e: any) => {
      toast.error("שגיאה בשכפול: " + (e?.message || "אירעה שגיאה"));
    },
  });
}
