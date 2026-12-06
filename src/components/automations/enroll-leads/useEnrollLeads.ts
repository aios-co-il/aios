import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

import {
  enrollmentPayload,
  runOutcome,
  type EnrollLead,
  type EnrollOutcome,
} from "./enrollLeads";
import { ENROLL_CANDIDATES_KEY } from "./useEnrollCandidates";

/** How many leads ended each way, and how many are done so far. */
export type EnrollProgress = Record<EnrollOutcome, number> & {
  done: number;
  total: number;
};

const EMPTY_PROGRESS: EnrollProgress = {
  ran: 0,
  skipped: 0,
  failed: 0,
  done: 0,
  total: 0,
};

/**
 * Runs the flow once per lead, one lead after another, so a large list does
 * not send all its first messages in the same second.
 */
export function useEnrollLeads(automationId: string) {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<EnrollProgress>(EMPTY_PROGRESS);

  const mutation = useMutation({
    mutationFn: async (leads: Array<EnrollLead>) => {
      setProgress({ ...EMPTY_PROGRESS, total: leads.length });
      for (const lead of leads) {
        const outcome = await enrollOne(automationId, lead);
        setProgress((prev) => ({
          ...prev,
          [outcome]: prev[outcome] + 1,
          done: prev.done + 1,
        }));
      }
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: [ENROLL_CANDIDATES_KEY] }),
  });

  function reset() {
    mutation.reset();
    setProgress(EMPTY_PROGRESS);
  }

  return {
    enroll: mutation.mutate,
    isEnrolling: mutation.isPending,
    progress,
    reset,
  };
}

/** Starts the flow for one lead; a failed call counts as failed and the rest go on. */
async function enrollOne(
  automationId: string,
  lead: EnrollLead,
): Promise<EnrollOutcome> {
  const { data, error } = await supabase.functions.invoke(
    "trigger-automation",
    {
      body: {
        automationId,
        tenant_id: lead.tenant_id,
        data: enrollmentPayload(lead),
      },
    },
  );
  if (error) {
    console.error(`[enroll-leads] lead ${lead.id} failed:`, error);
    return "failed";
  }
  return runOutcome(data);
}
