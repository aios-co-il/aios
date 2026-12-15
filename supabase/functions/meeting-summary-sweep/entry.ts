// Deploy entrypoint (supabase/config.toml): the outbound guard loads before the function.
import "../_shared/outbound-guard/install.ts";
import "./index.ts";
