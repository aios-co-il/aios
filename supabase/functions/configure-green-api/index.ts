// redeploy trigger: rebundle caller-line.ts and configure.ts split (PR #2408 / develop 279cb1be)
import { configureGreenApi } from "./configure.ts";

Deno.serve((req) => configureGreenApi(req));
