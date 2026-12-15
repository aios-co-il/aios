import { adminClient, userClient } from "./clients.ts";
import { createHandler } from "./request.ts";

Deno.serve(createHandler({ userClient, adminClient }));
