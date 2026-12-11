import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import {
  buildLeadRoutingPayload,
  resolveLeadClient,
} from "../_shared/lead-routing.ts";
import { givenLeadSource } from "../_shared/lead-source-events.ts";
import { redirectLeadAlert } from "./alert-redirect.ts";
import { triggerLeadCreated } from "./automation-trigger.ts";
import { resolveIntakeTenant } from "./intake-tenant.ts";
import { insertIntakeLead } from "./new-lead.ts";
import { tagNewLead } from "./new-lead-tag.ts";
import { parseIntakePayload } from "./parse-payload.ts";
import { corsHeaders, json } from "./respond.ts";
import { getExistingLead } from "./returning-lead.ts";
import { updateReturningLead } from "./returning-lead-update.ts";

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Optional shared secret (WEBHOOK_LEAD_INTAKE_SECRET). When set in Supabase
  // secrets, callers must pass x-webhook-secret header or ?secret= query param.
  // When unset, requests are accepted for backward compatibility with existing
  // Wix / Make / Zapier integrations until URLs are updated.
  const expectedSecret = Deno.env.get("WEBHOOK_LEAD_INTAKE_SECRET");
  if (expectedSecret) {
    const providedSecret =
      req.headers.get("x-webhook-secret") ??
      new URL(req.url).searchParams.get("secret");
    if (providedSecret !== expectedSecret) {
      return json({ error: "Unauthorized" }, 401);
    }
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);
    const url = new URL(req.url);
    const rawBody = await req.json();
    const { payload, parsedFormData } = parseIntakePayload(rawBody);

    const tenant = await resolveIntakeTenant(supabase, payload, url);
    if (tenant instanceof Response) {
      return tenant;
    }
    const { tenantId, agencyId } = tenant;

    const redirected = await redirectLeadAlert(
      supabase,
      { supabaseUrl, supabaseKey },
      url,
      rawBody,
      payload,
      tenantId,
    );
    if (redirected) {
      return redirected;
    }

    // Agency is optional — tenant_slug / tenant_id is enough to create the lead.

    const routedClient = await resolveLeadClient(
      supabase,
      tenantId!,
      payload.client_id,
    );
    const routingPayload = buildLeadRoutingPayload(
      routedClient,
      parsedFormData,
    );

    // Arrival source is saved exactly as sent (e.g. "FB"); none -> "other".
    const sentSource = givenLeadSource(payload.source);
    const leadSource = sentSource ?? "other";

    // ========== DEDUPLICATION LOGIC ==========
    const existingLead = await getExistingLead(supabase, tenantId, {
      phone: payload.phone,
      email: payload.email,
    });
    if (existingLead) {
      return await updateReturningLead(
        supabase,
        existingLead,
        payload,
        sentSource,
        tenantId,
      );
    }

    const inserted = await insertIntakeLead(supabase, {
      payload,
      leadSource,
      agencyId,
      tenantId,
      routedClient,
      parsedFormData,
      formQaSummary: routingPayload.form_qa_summary,
    });
    if (inserted instanceof Response) {
      return inserted;
    }
    const { lead } = inserted;

    if (payload.tag_name && tenantId) {
      await tagNewLead(supabase, tenantId, lead.id, payload.tag_name);
    }
    if (tenantId) {
      triggerLeadCreated(
        { supabaseUrl, supabaseKey },
        lead,
        routingPayload,
        tenantId,
      );
    }

    return json({
      success: true,
      lead_id: lead.id,
      message: "Lead created successfully",
      duplicate: false,
    });
  } catch (error) {
    console.error("💥 Webhook error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Internal server error";
    const errorStack = error instanceof Error ? error.stack : undefined;

    return json(
      {
        success: false,
        error: errorMessage,
        stack: errorStack,
      },
      500,
    );
  }
});
