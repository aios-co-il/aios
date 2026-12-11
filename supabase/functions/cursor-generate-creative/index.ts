// Dedicated Creative Cloud Agent — same Cursor runtime that made the
// premium Hebrew ads, separate from Carmen's coding sticky agent.
import { handleRequest } from "./request/handler.ts";

Deno.serve(handleRequest);
