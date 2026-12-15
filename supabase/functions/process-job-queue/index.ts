import { handleProcessJobQueue } from "./handler.ts";

Deno.serve(handleProcessJobQueue);
