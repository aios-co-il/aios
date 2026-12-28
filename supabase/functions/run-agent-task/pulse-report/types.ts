import { z } from "npm:zod@3.25.76";

/**
 * result.pulse_report of a pulse report task: whom to send to, as campaigners
 * ids. campaigner_ids get their own clients, whole_org_ids (owners) get every
 * client.
 */
export const pulseReportJobSchema = z.object({
  campaigner_ids: z.array(z.string().uuid()).default([]),
  whole_org_ids: z.array(z.string().uuid()).default([]),
});

export type PulseReportJob = z.infer<typeof pulseReportJobSchema>;
