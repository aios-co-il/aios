// Reads one integration-mapped form's leads since the given time, page by
// page, and processes each lead the same way on every page.
import { processFormLead } from "./form-lead.ts";
import type { FormMapping, SyncContext } from "./sync-context.ts";

export async function syncMappedForm(
  ctx: SyncContext,
  integration: any,
  accessToken: string,
  formId: string,
  mapping: FormMapping,
  sinceTimestamp: number,
): Promise<void> {
  try {
    const fbUrl = `https://graph.facebook.com/v19.0/${formId}/leads?access_token=${accessToken}&since=${sinceTimestamp}&limit=500`;
    const fbResponse = await fetch(fbUrl);

    if (!fbResponse.ok) {
      const errorText = await fbResponse.text();
      console.error(`Facebook API error for form ${formId}:`, errorText);
      ctx.totals.errors.push(
        `Form ${formId}: Facebook API error - ${errorText}`,
      );
      return;
    }

    const fbData = await fbResponse.json();
    for (const fbLead of fbData.data || []) {
      await processFormLead(ctx, integration, formId, mapping, fbLead);
    }

    // Handle pagination if there are more leads
    let nextUrl = fbData.paging?.next;
    while (nextUrl) {
      const nextResponse = await fetch(nextUrl);
      if (!nextResponse.ok) {
        break;
      }

      const nextData = await nextResponse.json();
      for (const fbLead of nextData.data || []) {
        await processFormLead(ctx, integration, formId, mapping, fbLead);
      }

      nextUrl = nextData.paging?.next;
    }
  } catch (formError) {
    console.error(`Error processing form ${formId}:`, formError);
    ctx.totals.errors.push(`Form ${formId}: ${formError}`);
  }
}
