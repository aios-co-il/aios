// Monthly Ahrefs refresh of every SEO report table, in chained batches.
import { handleRequest } from "./handler.ts";

Deno.serve(handleRequest);
