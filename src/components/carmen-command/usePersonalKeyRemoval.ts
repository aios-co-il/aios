import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

/** Remove the current user's key and report the persisted mutation result. */
export function usePersonalKeyRemoval(userId: string | undefined) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    // Removal is a current decision; never replay it against a replacement key.
    networkMode: "always",
    retry: false,
    mutationFn: async () => {
      if (!userId) {
        throw new Error("לא מחובר");
      }

      const { error } = await supabase
        .from("user_api_keys")
        .delete()
        .eq("user_id", userId);
      if (error) {
        throw new Error(error.message);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-api-key"] });
      toast({
        title: "המפתח הוסר",
        description: "הגישה לכרמן דרך המפתח האישי בוטלה",
      });
    },
    onError: (error) => {
      toast({
        title: "שגיאה",
        description: error.message || "מחיקת המפתח נכשלה",
        variant: "destructive",
      });
    },
  });
}
