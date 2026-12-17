import type { Tables } from "../_shared/database.types.ts";

export interface PublishRequest {
  post_id: string;
}

export type SocialChannel = Tables<"social_media_channels">;

export type SocialPost = Tables<"social_media_posts">;

export interface WordPressResult {
  success: boolean;
  error?: string;
  wordpress_post_id?: unknown;
  link?: unknown;
}

export interface LinkedInShareContent {
  shareCommentary: { text: string };
  shareMediaCategory: string;
  media?: Array<{
    status: string;
    originalUrl: string;
    title: { text: string };
  }>;
}
