// The first import of every function's deploy entrypoint, `<name>/entry.ts`
// (install.test.ts checks this), so the guard wraps fetch before any other
// module loads.
import { installOutboundGuardOutsideProduction } from "./guard-outside-production.ts";

installOutboundGuardOutsideProduction(Deno.env.get("SUPABASE_URL"));
