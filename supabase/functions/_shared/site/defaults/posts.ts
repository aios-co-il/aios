/** The academy's lessons. */
import type { PostDocument } from "../documents.ts";
import { MARKET_PYRAMID_POST } from "./post-market-pyramid.ts";
import { HOOK_STORY_OFFER_POST } from "./post-hook-story-offer.ts";
import { AI_IS_ENERGY_POST } from "./post-ai-is-energy.ts";
import { FOLLOW_UP_POST } from "./post-follow-up.ts";

/** The lessons by slug, in the order the academy lists them. */
export const ACADEMY_POSTS: Record<string, PostDocument> = {
  "market-pyramid": MARKET_PYRAMID_POST,
  "hook-story-offer": HOOK_STORY_OFFER_POST,
  "ai-is-energy": AI_IS_ENERGY_POST,
  "follow-up": FOLLOW_UP_POST,
};
