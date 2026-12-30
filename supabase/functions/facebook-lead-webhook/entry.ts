// Deploy entrypoint (supabase/config.toml): the outbound guard loads before the function.
import "../_shared/outbound-guard/install.ts";
import "./index.ts";

// redeploy trigger 2026-12-30: release 18 deploy stopped at an esm.sh 521
