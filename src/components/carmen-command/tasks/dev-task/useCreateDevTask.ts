import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { devTaskAction } from "@/lib/devTasks";
import { devTaskKeys, errorText, sessionToken } from "./devTaskApi";

/** Holds a new dev task's brief and saves it as a draft of the tenant. */
export function useCreateDevTask(tenantId: string | null, onDone: () => void) {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState("");
  const [expected, setExpected] = useState("");
  const [acceptance, setAcceptance] = useState("");
  const [agent, setAgent] = useState("cursor");
  const [priority, setPriority] = useState("normal");

  const create = useMutation({
    mutationFn: async () => {
      if (!title.trim()) {
        throw new Error("חסרה כותרת");
      }
      return devTaskAction(await sessionToken(), {
        action: "create",
        tenant_id: tenantId,
        priority,
        assigned_agent: agent,
        brief: {
          title: title.trim(),
          problem: problem || undefined,
          expected_behavior: expected || undefined,
          acceptance_criteria: acceptance || undefined,
        },
      });
    },
    onSuccess: () => {
      for (const queryKey of devTaskKeys(tenantId, null)) {
        qc.invalidateQueries({ queryKey });
      }
      toast.success("משימת הפיתוח נוצרה כטיוטה — אשרו כדי לשלוח");
      onDone();
    },
    onError: (error) => toast.error(errorText(error)),
  });

  return {
    fields: { title, problem, expected, acceptance },
    setters: { setTitle, setProblem, setExpected, setAcceptance },
    agent,
    setAgent,
    priority,
    setPriority,
    create,
  };
}
