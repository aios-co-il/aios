/**
 * The two requests of carmen-persona-image, for a signed-in member of the org:
 * `draft` makes two pictures from a description for the user to pick from;
 * `skins` makes a saved character's role skins from its picture, in the
 * background. Each is capped per org per day (claim_carmen_persona_image_run).
 */

import { tenantUserAccess } from "../_shared/auth/tenant-access.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { asUuidOrNull } from "../_shared/uuid.ts";
import {
  PERSONA_IMAGE_BUCKET,
  draftPicturePath,
  isOrgPersonaPicture,
} from "./paths.ts";
import {
  PERSONA_SKIN_SLUGS,
  characterPrompt,
} from "../_shared/carmen/persona-skins.ts";
import { type MakeImage, makePersonaSkins } from "./skins.ts";
import { DAILY_CAPS, claim } from "./cap.ts";

export { DAILY_CAPS };

const DRAFT_OPTIONS = 2;
/** How long a link to an offered picture works. */
const SIGNED_LINK_SECONDS = 60 * 60;

export interface PersonaImageDeps {
  /** Service role: storage writes, the daily cap and the skin writes. */
  db: DbClient;
  /** The caller's own client (RLS): which character they may see, and signed links. */
  asCaller: DbClient;
  userId: string;
  /** The picture model on the keys the org runs on, or null when it has none. */
  imageMaker: (tenantId: string) => Promise<MakeImage | null>;
  /** Keeps the function alive for work that outlives the response. */
  background: (task: Promise<unknown>) => void;
}

/** A request let through, with the org's picture model. */
type PersonaImageRun = PersonaImageDeps & { makeImage: MakeImage };

export interface Reply {
  status: number;
  body: Record<string, unknown>;
}

const fail = (status: number, error: string): Reply => ({
  status,
  body: { error },
});

export async function handlePersonaImage(
  input: Record<string, unknown>,
  deps: PersonaImageDeps,
): Promise<Reply> {
  const tenantId = asUuidOrNull(input.tenantId);
  if (!tenantId) {
    return fail(400, "Missing organization");
  }
  const access = await tenantUserAccess(deps.db, tenantId, deps.userId);
  if (!access.member && !access.superAdmin) {
    console.warn("[carmen-persona-image] refused: not a member of the org");
    return fail(403, "Forbidden");
  }
  if (input.action !== "draft" && input.action !== "skins") {
    return fail(400, "Unknown action");
  }
  const makeImage = await deps.imageMaker(tenantId);
  if (!makeImage) {
    return fail(503, "מנוע יצירת התמונות אינו מוגדר");
  }
  if (input.action === "draft") {
    return await draft(tenantId, input.description, { ...deps, makeImage });
  }
  return await skins(tenantId, input.personaId, { ...deps, makeImage });
}

async function draft(
  tenantId: string,
  description: unknown,
  deps: PersonaImageRun,
): Promise<Reply> {
  const text = typeof description === "string" ? description.trim() : "";
  if (!text || text.length > 1000) {
    return fail(400, "תארו את הדמות (עד 1000 תווים)");
  }
  if (!(await claim(deps.db, deps.userId, tenantId, "draft"))) {
    return fail(429, "הגעתם למכסת יצירת התמונות להיום");
  }
  const options = await Promise.allSettled(
    Array.from({ length: DRAFT_OPTIONS }, () =>
      storeDraft(tenantId, characterPrompt(text), deps),
    ),
  );
  const made = options.flatMap((option) => {
    if (option.status === "fulfilled") {
      return [option.value];
    }
    console.error("[carmen-persona-image] draft failed", option.reason);
    return [];
  });
  return made.length > 0
    ? { status: 200, body: { options: made } }
    : fail(502, "יצירת התמונה נכשלה");
}

async function storeDraft(
  tenantId: string,
  prompt: string,
  deps: PersonaImageRun,
) {
  const bytes = await deps.makeImage(prompt);
  const path = draftPicturePath(tenantId);
  const { error } = await deps.db.storage
    .from(PERSONA_IMAGE_BUCKET)
    .upload(path, bytes, { contentType: "image/png", upsert: false });
  if (error) {
    throw new Error(`upload failed: ${error.message}`);
  }
  // Signed by the server for the org this request was authorised for, not
  // the caller's active org, which another tab may have switched meanwhile.
  const { data, error: signError } = await deps.db.storage
    .from(PERSONA_IMAGE_BUCKET)
    .createSignedUrl(path, SIGNED_LINK_SECONDS);
  if (signError || !data) {
    throw new Error(`signing failed: ${signError?.message}`);
  }
  return { path, url: data.signedUrl };
}

async function skins(
  tenantId: string,
  personaId: unknown,
  deps: PersonaImageRun,
): Promise<Reply> {
  const id = asUuidOrNull(personaId);
  if (!id) {
    return fail(400, "Missing character");
  }
  // Written as the caller, so RLS lets through only a character they may edit
  // (their own, or the org's for an owner); the write itself changes nothing else.
  const { data: persona, error } = await deps.asCaller
    .from("carmen_personas")
    .update({ updated_by: deps.userId })
    .eq("id", id)
    .eq("tenant_id", tenantId)
    .select("id, image_path")
    .maybeSingle();
  if (error) {
    throw new Error(`carmen_personas edit check failed: ${error.message}`);
  }
  const imagePath = persona?.image_path;
  if (!isOrgPersonaPicture(tenantId, imagePath)) {
    return fail(
      404,
      "Character not found, not yours to edit, or has no picture",
    );
  }
  if (!(await claim(deps.db, deps.userId, tenantId, "skins"))) {
    return fail(429, `הגעתם למכסת הדמויות להיום (${DAILY_CAPS.skins} ביום)`);
  }
  deps.background(
    makePersonaSkins({
      db: deps.db,
      makeImage: deps.makeImage,
      tenantId,
      personaId: id,
      imagePath,
    }),
  );
  return {
    status: 202,
    body: { started: true, total: PERSONA_SKIN_SLUGS.length },
  };
}
