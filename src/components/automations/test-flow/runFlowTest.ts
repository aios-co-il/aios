import { supabase } from "@/integrations/supabase/client";
import { parseFacebookParamsFromNotes } from "./leadNotes";
import type { FlowTestResult, LastMessageData, TestLead } from "./types";

/** Runs the automation once on test data through trigger-automation. */
export function invokeFlowTest(
  automationId: string,
  tenantId: string | null,
  data: Record<string, unknown>,
) {
  return supabase.functions.invoke("trigger-automation", {
    body: { automationId, tenant_id: tenantId, data },
  });
}

/** One run on the pulled WhatsApp message. */
export async function runWhatsAppTest(
  automationId: string,
  tenantId: string | null,
  message: LastMessageData,
): Promise<Array<FlowTestResult>> {
  const response = await invokeFlowTest(automationId, tenantId, {
    test: true,
    ...message,
    timestamp: new Date().toISOString(),
  });
  if (response.error) {
    throw response.error;
  }
  return [
    {
      leadId: "whatsapp",
      leadName: message.sender_name,
      success: true,
      data: response.data,
    },
  ];
}

/** The test data for one lead: its fields, then fb_ params from its notes. */
function leadTestData(lead: TestLead) {
  const testData: Record<string, unknown> = {
    test: true,
    ...(lead.fromFacebook
      ? {
          facebook_form_id: lead.facebook_form_id,
          facebook_leadgen_id: lead.facebook_leadgen_id,
        }
      : { lead_id: lead.id }),
    contact_name: lead.contact_name || lead.company_name,
    company_name: lead.company_name,
    phone: lead.phone,
    email: lead.email,
    source: lead.source,
    notes: lead.notes,
    industry: lead.industry,
    manychat_subscriber_id: lead.manychat_subscriber_id,
    timestamp: new Date().toISOString(),
  };
  parseFacebookParamsFromNotes(lead.notes).forEach(({ key, value }) => {
    if (!(key in testData)) {
      testData[key] = value;
    }
  });
  return testData;
}

/** One run per selected lead, in selection order; a failure stays per lead. */
export async function runLeadTests(
  automationId: string,
  tenantId: string | null,
  selectedLeadIds: Set<string>,
  leads: Array<TestLead>,
): Promise<Array<FlowTestResult>> {
  if (selectedLeadIds.size === 0) {
    throw new Error("יש לבחור לפחות ליד אחד");
  }
  const results: Array<FlowTestResult> = [];
  for (const leadId of selectedLeadIds) {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) {
      continue;
    }
    const leadName = lead.company_name || lead.contact_name || "ליד";
    try {
      const response = await invokeFlowTest(
        automationId,
        tenantId,
        leadTestData(lead),
      );
      results.push(
        response.error
          ? { leadId, leadName, success: false, error: response.error.message }
          : { leadId, leadName, success: true, data: response.data },
      );
    } catch (err) {
      results.push({
        leadId,
        leadName,
        success: false,
        error: (err as Error).message,
      });
    }
  }
  return results;
}
