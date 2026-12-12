import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { buildManualTestData } from "./manualTestData";
import { invokeFlowTest, runLeadTests, runWhatsAppTest } from "./runFlowTest";
import type {
  FlowTestResult,
  InputMode,
  LastMessageData,
  ManualLeadInput,
  TestLead,
  TestTriggerConfig,
} from "./types";

interface FlowTestRunInput {
  automationId: string;
  tenantId: string | null;
  isWhatsAppTrigger: boolean;
  isFacebookTrigger: boolean;
  triggerConfig: TestTriggerConfig;
  message: LastMessageData | null;
  inputMode: InputMode;
  manualData: ManualLeadInput;
  selectedLeadIds: Set<string>;
  leads: Array<TestLead>;
}

/** One manual run with the typed-in lead. */
async function runManualTest(input: FlowTestRunInput) {
  const testData = buildManualTestData(
    input.manualData,
    input.triggerConfig,
    input.isFacebookTrigger,
  );
  const response = await invokeFlowTest(
    input.automationId,
    input.tenantId,
    testData,
  );
  if (response.error) {
    throw response.error;
  }
  const { contact_name, company_name } = input.manualData;
  return [
    {
      leadId: "manual",
      leadName: contact_name || company_name || "ידני",
      success: true,
      data: response.data,
    },
  ];
}

/** Runs the test the dialog is set up for: WhatsApp message, manual or leads. */
function runFlowTest(input: FlowTestRunInput): Promise<Array<FlowTestResult>> {
  const { automationId, tenantId } = input;
  if (input.message && input.isWhatsAppTrigger) {
    return runWhatsAppTest(automationId, tenantId, input.message);
  }
  if (input.inputMode === "manual") {
    return runManualTest(input);
  }
  return runLeadTests(
    automationId,
    tenantId,
    input.selectedLeadIds,
    input.leads,
  );
}

/** The test run, its results, and the history refresh after it. */
export function useFlowTestRun(input: FlowTestRunInput) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [results, setResults] = useState<Array<FlowTestResult>>([]);
  const mutation = useMutation({
    mutationFn: () => runFlowTest(input),
    onSuccess: (runResults) => {
      setResults(runResults);
      const successCount = runResults.filter((r) => r.success).length;
      toast({
        title: "בדיקה הושלמה",
        description: `${successCount}/${runResults.length} הצליחו`,
      });
      // Refresh execution history so the new run shows up immediately
      const { automationId, tenantId } = input;
      queryClient.invalidateQueries({
        queryKey: ["automation-logs-flow", automationId, tenantId],
      });
      queryClient.invalidateQueries({
        queryKey: ["automation-logs", automationId, tenantId],
      });
    },
    onError: (error: Error) => {
      setResults([
        { leadId: "", leadName: "", success: false, error: error.message },
      ]);
      toast({
        title: "שגיאה בבדיקה",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  return { mutation, results, setResults };
}
