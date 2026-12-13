import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

/** The automation being shared, as the dialog reads it. */
export interface SharedAutomation {
  id?: string;
  name?: string;
}

interface CloneResult {
  success?: boolean;
  error?: string;
}

const SHARED_NOTE =
  "הארגונים החדשים רואים את האוטומציה כצפייה בלבד (read-only). היא תמשיך לרוץ פעם אחת מהארגון הנוכחי.";

/**
 * The tenants picked to share with, and the clone-automation-to-tenant call
 * that shares the automation with them. A run that shares with at least one
 * tenant clears the picks and closes the dialog.
 */
export function useCloneAutomation(
  automation: SharedAutomation | null | undefined,
  onOpenChange: (open: boolean) => void,
) {
  const { toast } = useToast();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  async function handleClone() {
    if (selected.size === 0) {
      return;
    }
    setSubmitting(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const { data, error } = await supabase.functions.invoke(
        "clone-automation-to-tenant",
        {
          headers: { Authorization: `Bearer ${session?.access_token}` },
          body: {
            // A missing automation fails here, as before, and shows the error toast.
            automation_id: (automation as SharedAutomation).id,
            target_tenant_ids: Array.from(selected),
          },
        },
      );
      if (error) {
        throw error;
      }
      const results: Array<CloneResult> =
        (data as { results?: Array<CloneResult> } | null)?.results || [];
      const ok = results.filter((r) => r.success).length;
      const failed = results.filter((r) => !r.success);
      toast({
        title: ok > 0 ? `שותף ל-${ok} ארגונים` : "השיתוף נכשל",
        description:
          failed.length > 0
            ? `נכשל ב-${failed.length}: ${failed.map((f) => f.error).join(", ")}`
            : SHARED_NOTE,
        variant: ok === 0 ? "destructive" : "default",
      });
      if (ok > 0) {
        setSelected(new Set());
        onOpenChange(false);
      }
    } catch (e) {
      toast({
        title: "שגיאה בשכפול",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return { selected, toggle, submitting, handleClone };
}
