// github-agent: AIOS support agent that analyzes errors, checks a user's
// permissions and opens auto-fix PRs after approval. The handler lives in
// handler.ts.

import { handle } from "./handler.ts";

Deno.serve(handle);
