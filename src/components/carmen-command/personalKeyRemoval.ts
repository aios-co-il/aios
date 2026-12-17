import { supabase } from "@/integrations/supabase/client";
import type { useToast } from "@/hooks/use-toast";

/** Remove the caller's personal key, reporting success only after the delete succeeds. */
export async function removePersonalKey(
  setBusy: (busy: boolean) => void,
  toast: ReturnType<typeof useToast>["toast"],
  invalidate: () => void,
) {
  setBusy(true);
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return;
    }
    const { error } = await supabase
      .from("user_api_keys")
      .delete()
      .eq("user_id", user.id);
    if (error) {
      throw new Error(error.message);
    }
    invalidate();
    toast({
      title: "המפתח הוסר",
      description: "הגישה לכרמן דרך המפתח האישי בוטלה",
    });
  } catch (error) {
    toast({
      title: "שגיאה",
      description: error instanceof Error ? error.message : "מחיקת המפתח נכשלה",
      variant: "destructive",
    });
  } finally {
    setBusy(false);
  }
}
