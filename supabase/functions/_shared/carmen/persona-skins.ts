/**
 * What the image model is asked for: the character from the user's
 * description, then each role skin as the same character at that job.
 */

import { CARMEN_ROLES } from "./skin-roles.ts";

/** Each role skin's job, in English for the image model. */
const ROLE_JOBS: Record<string, string> = {
  marketing_manager: "a marketing manager presenting a growth chart",
  copywriter: "a copywriter writing on a laptop with a pen behind the ear",
  video_director: "a video director holding a clapperboard",
  creative_direct: "a graphic designer holding a drawing tablet and stylus",
  video_editor: "a video editor wearing headphones beside a timeline screen",
  web_builder: "a website builder with a laptop showing a web page layout",
  automator: "an automation expert connecting glowing workflow nodes",
  cfo: "a finance manager holding a calculator and an invoice",
  campaigner: "a paid-ads campaign manager with a megaphone and ad cards",
  seo: "an SEO expert holding a magnifying glass over a search bar",
  analyst: "a data analyst pointing at a dashboard with charts",
};

/** The skins to make: every public role that has a job above. */
export const PERSONA_SKIN_SLUGS: Array<string> = CARMEN_ROLES.map(
  (role) => role.slug,
).filter((slug) => slug in ROLE_JOBS);

/** The character itself, from the user's description. */
export function characterPrompt(description: string): string {
  return [
    "A friendly AI assistant character for a business app.",
    "Full body, centered, front facing, the whole head and hair visible with a margin above.",
    "Polished stylised 3D illustration, soft studio light, crisp silhouette.",
    "Transparent background, nothing behind the character, no text, no logo, no frame.",
    `Character description: ${description}`,
  ].join(" ");
}

/** The same character at one role's job, for that role's skin. */
export function skinPrompt(slug: string): string {
  return [
    "The same character as in the reference picture: same face, hair, colours,",
    "proportions and art style. Keep it recognisably the same character.",
    `Show the character as ${ROLE_JOBS[slug]}, with props and clothing that fit the job.`,
    "Full body, centered, transparent background, nothing behind the character, no text, no logo, no frame.",
  ].join(" ");
}
