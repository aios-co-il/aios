import type { SocialChannel, SocialPost } from "./indexTypes.ts";

/** Publish the prepared social post through the selected Facebook page. */
export async function publishToFacebook(
  channel: SocialChannel,
  post: SocialPost,
): Promise<string | null> {
  if (!channel.access_token || !channel.channel_id) {
    throw new Error("Facebook: missing access_token or page_id");
  }

  const url = `https://graph.facebook.com/v19.0/${channel.channel_id}/feed`;
  const body: Record<string, string> = {
    message: post.content,
    access_token: channel.access_token,
  };

  // If there's an image, use /photos endpoint
  if (
    post.post_type === "image" &&
    post.media_urls &&
    post.media_urls.length > 0
  ) {
    const photoUrl = `https://graph.facebook.com/v19.0/${channel.channel_id}/photos`;
    const photoBody = {
      url: post.media_urls[0],
      caption: post.content,
      access_token: channel.access_token,
    };
    const resp = await fetch(photoUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(photoBody),
    });
    const data = await resp.json();
    if (data.error) {
      throw new Error(data.error.message);
    }
    return data.id;
  }

  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await resp.json();
  if (data.error) {
    throw new Error(data.error.message);
  }
  return data.id;
}
