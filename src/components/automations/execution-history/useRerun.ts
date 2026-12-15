import { useState } from "react";
import type { MouseEvent } from "react";
import { toast } from "@/hooks/use-toast";
import { rerunRun } from "./rerunRun";
import type { AutomationLog } from "./types";

/** Re-runs one logged run and refreshes the history a moment later. */
export function useRerun(automationId: string, refetch: () => unknown) {
  const [rerunningId, setRerunningId] = useState<string | null>(null);

  async function handleRerun(log: AutomationLog, e: MouseEvent) {
    e.stopPropagation();
    if (!log.payload) {
      toast({ title: "אין נתונים לריצה חוזרת", variant: "destructive" });
      return;
    }
    setRerunningId(log.id);
    try {
      const { error } = await rerunRun(automationId, log.payload);
      if (error) {
        throw error;
      }
      toast({
        title: "הריצה הופעלה מחדש",
        description: "בדוק את ההיסטוריה לתוצאה",
      });
      setTimeout(() => refetch(), 1500);
    } catch (err) {
      toast({
        title: "שגיאה בהרצה מחדש",
        description: (err as { message?: string }).message,
        variant: "destructive",
      });
    } finally {
      setRerunningId(null);
    }
  }

  return { rerunningId, handleRerun };
}
