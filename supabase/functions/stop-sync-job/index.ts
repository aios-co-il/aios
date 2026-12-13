import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { refuseUnlessTenantMember } from "../_shared/auth/tenant-member-gate.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const userClient = createClient(
      supabaseUrl,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      {
        global: { headers: { Authorization: authHeader } },
      },
    );
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { jobId, tenantId } = await req.json();

    if (!jobId && !tenantId) {
      return new Response(
        JSON.stringify({ error: "Missing jobId or tenantId" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // The caller must belong to the tenant whose jobs are stopped: the one
    // named, else the job's own.
    let scopeTenant = tenantId;
    if (!scopeTenant) {
      const { data: job } = await supabase
        .from("sync_jobs")
        .select("tenant_id")
        .eq("id", jobId)
        .maybeSingle();
      if (!job) {
        return new Response(JSON.stringify({ success: true, stoppedJobs: 0 }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      scopeTenant = job.tenant_id;
    }
    const refused = await refuseUnlessTenantMember(
      supabase,
      scopeTenant,
      user.id,
      corsHeaders,
    );
    if (refused) {
      return refused;
    }

    let query = supabase.from("sync_jobs").update({
      status: "failed",
      completed_at: new Date().toISOString(),
      error_message: "Stopped by user",
      updated_at: new Date().toISOString(),
    });

    if (jobId) {
      query = query.eq("id", jobId).eq("tenant_id", scopeTenant);
    } else {
      query = query
        .eq("tenant_id", scopeTenant)
        .eq("job_type", "manychat_sync")
        .in("status", ["pending", "running"]);
    }

    const { data, error } = await query.select();

    if (error) {
      console.error("Failed to stop job:", error);
      return new Response(
        JSON.stringify({ error: "Failed to stop job", details: error }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    return new Response(
      JSON.stringify({ success: true, stoppedJobs: data?.length || 0 }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("Stop sync error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
