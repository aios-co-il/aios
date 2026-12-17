// redeploy trigger: rebundle wa-gateway/line-gateway-url.ts + probes/whatsapp-lines.ts (#2413 / 5cb22029)
// Deploy entrypoint (supabase/config.toml): the outbound guard loads before the function.
import "../_shared/outbound-guard/install.ts";
import "./index.ts";
