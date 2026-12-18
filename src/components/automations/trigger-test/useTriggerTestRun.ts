import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import type { TestPayload, TestResult } from "./types";

interface RunInput {
  tenantId: string | null | undefined;
  automationId: string;
  automationName: string;
  triggerType: string;
  payload: TestPayload;
}

/** Runs this one automation through trigger-automation in test mode. */
export function useTriggerTestRun(input: RunInput) {
  const { toast } = useToast();
  const [isRunning, setIsRunning] = useState(false);
  const [testResult, setTestResult] = useState<TestResult | null>(null);

  async function handleRun() {
    const { tenantId } = input;
    if (!tenantId) {
      return;
    }
    setIsRunning(true);
    setTestResult(null);
    try {
      // trigger-automation reads the test flag from the payload, not the body.
      const finalPayload: TestPayload = { ...input.payload, test: true };
      // Remove internal keys
      delete finalPayload._raw_json;
      const { data, error } = await supabase.functions.invoke(
        "trigger-automation",
        {
          body: {
            automationId: input.automationId,
            trigger_type: input.triggerType,
            tenant_id: tenantId,
            payload: finalPayload,
            test: true, // bypass trigger validation
          },
        },
      );
      if (error) {
        throw error;
      }
      setTestResult(data);
      const success = data?.success !== false && !data?.error;
      toast({
        title: success ? "הטריגר הופעל בהצלחה" : "הטריגר נכשל",
        description: success
          ? `האוטומציה "${input.automationName}" הורצה`
          : data?.error || "שגיאה לא ידועה",
        variant: success ? "default" : "destructive",
      });
    } catch (err) {
      const message = (err as Error).message;
      setTestResult({ error: message });
      toast({
        title: "שגיאה בהפעלת הטריגר",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsRunning(false);
    }
  }

  return { isRunning, testResult, handleRun };
}
