import { createServiceClient } from "./http.ts";
import { createHandler } from "./request.ts";

Deno.serve(createHandler(createServiceClient));
