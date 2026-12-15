// The clip job: the chosen video engine, with the OpenRouter fallback when it fails.
import { runClipWithFallback } from "./clip-fallback.ts";
import { withinApprovedPrice } from "./jobs/clip-price.ts";
import { generateClip } from "./jobs/clip.ts";
import type { JobContext } from "./handlers.ts";
import {
  getVideoProvider,
  PREVIEW_PROVIDER,
  usesVaultKey,
} from "./providers/index.ts";
import { openRouterKey, resolveMediaKeys } from "./tenant-keys.ts";

/** Runs one clip run on its engine, falling back to OpenRouter within the approved price. */
export async function runClip(ctx: JobContext) {
  const keys = await resolveMediaKeys(ctx.db, ctx.run.tenant_id);
  const name =
    ctx.run.input?.provider || process.env.VIDEO_PROVIDER || PREVIEW_PROVIDER;
  // Read from Vault only for the engine that needs it: the chosen engine, a saved
  // OpenRouter fallback job being resumed, or the fallback itself (resolved on demand).
  if (usesVaultKey(name) || usesVaultKey(ctx.run.provider)) {
    keys.openRouterKey = await openRouterKey(ctx.db, ctx.run.tenant_id);
  }
  return runClipWithFallback({
    name,
    keys,
    resolveOpenRouterKey: async () =>
      (keys.openRouterKey ??= await openRouterKey(ctx.db, ctx.run.tenant_id)),
    savedProvider: ctx.run.provider ?? null,
    savedJobId: ctx.run.provider_job_id ?? null,
    affordable: async (next) => {
      try {
        return await withinApprovedPrice({
          db: ctx.db,
          run: ctx.run,
          approved: getVideoProvider(name, keys),
          replacement: getVideoProvider(next, keys),
        });
      } catch {
        return false;
      }
    },
    run: (providerName, fallbackFrom) =>
      generateClip({
        ...ctx,
        provider: getVideoProvider(providerName, keys),
        fallbackFrom,
      }),
    log: (line) => console.log(`[clip] ${ctx.run.id} ${line}`),
  });
}
