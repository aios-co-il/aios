import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  toolStringListSchema,
} from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type CreateSocialPostArgs = {
  title: string;
  content: string;
  post_type?: "text" | "image" | "video" | "carousel";
  media_urls?: Array<string>;
};

/** Preserves the existing create_social_post executor and side-effect order. */
export async function executeCreateSocialPost(
  args: CreateSocialPostArgs,
  context: ToolExecutionContext,
) {
  const input = createSocialPostInputSchema.parse(args);

  const { supabase, tenantId, userId } = context;

  // Insert into both social_media_posts (for publishing) and social_gantt_posts (for planning view)
  const postData = {
    tenant_id: tenantId,
    title: input.title,
    content: input.content,
    post_type: input.post_type || "image",
    media_urls: input.media_urls || [],
    status: "draft",
    created_by: userId !== "system" ? userId : null,
  };
  const { data, error } = await supabase
    .from("social_media_posts")
    .insert(postData)
    .select("id, title, content, post_type, media_urls, status")
    .single();
  if (error) {
    throw error;
  }
  // Also create in gantt for visibility in the content calendar
  const today = new Date().toISOString().split("T")[0];
  try {
    await supabase.from("social_gantt_posts").insert({
      tenant_id: tenantId,
      topic: input.title,
      copy_text: input.content,
      platform: "facebook",
      status: "draft",
      scheduled_date: today,
      creative_url: input.media_urls?.[0] || null,
    });
  } catch {
    /* non-critical */
  }
  return {
    success: true,
    post_id: data.id,
    title: data.title,
    content: data.content,
    media_urls: data.media_urls,
    status: "draft",
    message: "הפוסט נוצר בהצלחה כטיוטה במודול סושיאל מדיה",
  };
}

/** Fields consumed by createSocialPost; parse once before executing the tool. */
const createSocialPostInputSchema = toolInputObjectSchema.pipe(
  z.object({
    title: optionalToolTextSchema.pipe(
      z.string({ required_error: "title is required" }),
    ),
    content: optionalToolTextSchema.pipe(
      z.string({ required_error: "content is required" }),
    ),
    post_type: optionalToolTextSchema,
    media_urls: toolStringListSchema,
  }),
);
