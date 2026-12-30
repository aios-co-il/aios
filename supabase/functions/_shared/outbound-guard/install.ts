// The first import of every function's deploy entrypoint, `<name>/entry.ts`
// (install.test.ts checks this), so both wrap fetch before any other module
// loads.
import { installLinePacing } from "../line-pacing/install.ts";
import { installOutboundGuardOutsideProduction } from "./guard-outside-production.ts";

// Inside the guard, so a send that the guard blocks takes no turn on its line.
installLinePacing(
  Deno.env.get("SUPABASE_URL"),
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
);
installOutboundGuardOutsideProduction(Deno.env.get("SUPABASE_URL"));
