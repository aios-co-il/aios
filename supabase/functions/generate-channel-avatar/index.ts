import { serviceClient } from "../_shared/supabase-clients.ts";
import { refuseUnlessChannelAdmin } from "./access.ts";
import { makeChannelPicture } from "./picture.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = serviceClient();

    const { prompt, channelId, tenantId } = await req.json();
    if (!prompt || !channelId || !tenantId) {
      return new Response(
        JSON.stringify({ error: "Missing prompt, channelId or tenantId" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const refused = await refuseUnlessChannelAdmin(
      req,
      supabase,
      { channelId, tenantId },
      corsHeaders,
    );
    if (refused) {
      return refused;
    }

    const picture = await makeChannelPicture(supabase, tenantId, prompt);
    if (!picture) {
      return new Response(
        JSON.stringify({
          error: "אין מנוע תמונות מחובר. מחברים אחד בהגדרות מודלי ה-AI.",
        }),
        {
          status: 503,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Upload to storage
    const filePath = `avatars/${channelId}-${Date.now()}.${picture.mime.split("/")[1]}`;
    const { error: uploadError } = await supabase.storage
      .from("team-chat-files")
      .upload(filePath, picture.bytes, {
        contentType: picture.mime,
        upsert: true,
      });

    if (uploadError) {
      console.error("Storage upload error:", uploadError);
      throw new Error("Failed to upload avatar to storage");
    }

    const { data: urlData } = supabase.storage
      .from("team-chat-files")
      .getPublicUrl(filePath);

    // Update channel avatar_url
    const { error: updateError } = await supabase
      .from("team_channels")
      .update({ avatar_url: urlData.publicUrl })
      .eq("id", channelId)
      .eq("tenant_id", tenantId);

    if (updateError) {
      console.error("Channel update error:", updateError);
      throw new Error("Failed to update channel avatar");
    }

    return new Response(JSON.stringify({ avatar_url: urlData.publicUrl }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-channel-avatar error:", e);
    return new Response(
      JSON.stringify({
        error: e instanceof Error ? e.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
