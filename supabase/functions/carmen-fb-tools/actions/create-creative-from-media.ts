import type { FbActionCtx, FbActionResult } from "./context.ts";
import { err } from "../http.ts";
import { FB_VERSION, fbPost } from "../graph.ts";
import { getClientAdAccount } from "../ad-account.ts";

export async function createCreativeFromMedia(
  ctx: FbActionCtx,
): Promise<FbActionResult> {
  const { body, supabase, tenant_id, token } = ctx;
  // Build a creative from a media row in marketing_media_library + page_id + link
  const {
    client_id,
    media_id,
    page_id,
    message,
    link,
    name,
    call_to_action_type = "LEARN_MORE",
    lead_form_id,
  } = body;
  if (!client_id || !media_id || !page_id || !message) {
    return err("client_id, media_id, page_id, message required");
  }
  const adAccount = await getClientAdAccount(supabase, tenant_id, client_id);
  if (!adAccount) {
    return err("client_no_ad_account");
  }
  const { data: media } = await supabase
    .from("marketing_media_library")
    .select("bucket_path, mime_type")
    .eq("id", media_id)
    .eq("tenant_id", tenant_id)
    .maybeSingle();
  if (!media) {
    return err("media_not_found");
  }
  if (
    !("ad_ready" in media && media.ad_ready) &&
    !/^image|^video/.test(media.mime_type)
  ) {
    return err("media_not_ad_ready");
  }

  // Get signed URL to download from our bucket then upload to FB.
  const { data: signed } = await supabase.storage
    .from("carmen-media")
    .createSignedUrl(media.bucket_path, 600);
  if (!signed?.signedUrl) {
    return err("signed_url_failed");
  }
  const fileRes = await fetch(signed.signedUrl);
  const blob = await fileRes.blob();

  const isVideo = String(media.mime_type).startsWith("video/");
  let imageHash: string | undefined;
  let videoId: string | undefined;
  if (isVideo) {
    const fd = new FormData();
    fd.append("access_token", token);
    fd.append("source", blob, "video.mp4");
    const r = await fetch(
      `https://graph.facebook.com/${FB_VERSION}/act_${adAccount.replace(/^act_/, "")}/advideos`,
      { method: "POST", body: fd },
    );
    const j = await r.json();
    if (j?.error) {
      return err("fb_video_upload_failed", 400, { fb_error: j.error });
    }
    videoId = j.id;
  } else {
    const fd = new FormData();
    fd.append("access_token", token);
    fd.append(
      "source",
      blob,
      "image." + (media.mime_type.split("/")[1] || "jpg"),
    );
    const r = await fetch(
      `https://graph.facebook.com/${FB_VERSION}/act_${adAccount.replace(/^act_/, "")}/adimages`,
      { method: "POST", body: fd },
    );
    const j = await r.json();
    if (j?.error) {
      return err("fb_image_upload_failed", 400, { fb_error: j.error });
    }
    const images: { [name: string]: { hash?: string } } | undefined = j?.images;
    const hashes = images ? Object.values(images)[0] : null;
    imageHash = hashes?.hash;
  }

  const link_data: {
    message: string;
    link: string;
    call_to_action: {
      type: string;
      value: { lead_gen_form_id: string } | { link: string };
    };
    image_hash?: string;
  } = {
    message,
    link: link || `https://fb.me/${page_id}`,
    call_to_action: {
      type: call_to_action_type,
      value: lead_form_id
        ? { lead_gen_form_id: lead_form_id }
        : { link: link || `https://fb.me/${page_id}` },
    },
  };
  if (imageHash) {
    link_data.image_hash = imageHash;
  }
  const video_data = videoId
    ? {
        video_id: videoId,
        message,
        call_to_action: {
          type: call_to_action_type,
          value: lead_form_id
            ? { lead_gen_form_id: lead_form_id }
            : { link: link || `https://fb.me/${page_id}` },
        },
      }
    : null;

  const params = {
    name: name || `Carmen creative ${new Date().toISOString().slice(0, 10)}`,
    object_story_spec: video_data
      ? { page_id, video_data }
      : { page_id, link_data },
  };
  const r = await fbPost(
    `act_${adAccount.replace(/^act_/, "")}/adcreatives`,
    params,
    token,
  );
  if (!r.ok) {
    return err("fb_api_error", 400, { fb_error: r.json?.error });
  }

  await supabase
    .from("marketing_media_library")
    .update({
      usage_count:
        ((
          await supabase
            .from("marketing_media_library")
            .select("usage_count")
            .eq("id", media_id)
            .single()
        ).data?.usage_count ?? NaN) + 1 || 1,
    })
    .eq("id", media_id);
  return {
    creative_id: r.json.id,
    media_id,
    image_hash: imageHash,
    video_id: videoId,
  };
}
