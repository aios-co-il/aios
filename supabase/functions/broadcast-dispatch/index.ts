import { handleRequest } from "./run/handle-request.ts";

Deno.serve(handleRequest);
