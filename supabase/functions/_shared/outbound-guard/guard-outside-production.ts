// Supabase Branching deploys the same source to Production, the persistent
// `develop` branch (Staging) and PR preview branches, so the guard keys on
// SUPABASE_URL: the platform sets it per project and secrets cannot override
// SUPABASE_* names. Every project other than Production is guarded; there is
// no opt-out flag.
import { installStagingOutboundGuard } from "../staging-outbound.mjs";
import { isProductionSupabaseUrl } from "./production-project.ts";

/** Installs the outbound guard unless `supabaseUrl` is Production's address. */
export function installOutboundGuardOutsideProduction(
  supabaseUrl: string | undefined,
  install: (ownUrl: string) => void = installStagingOutboundGuard,
): boolean {
  if (!supabaseUrl) {
    throw new Error("SUPABASE_URL is not set; refusing to start unguarded");
  }
  if (isProductionSupabaseUrl(supabaseUrl)) {
    return false;
  }
  install(supabaseUrl);

  return true;
}
