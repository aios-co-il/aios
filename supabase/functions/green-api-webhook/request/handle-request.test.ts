import { assertRefusesBadRequests } from "../../_shared/http/webhook-body-refusal.test-fixture.ts";
import { handleRequest } from "./handle-request.ts";

Deno.test(
  "green-api-webhook refuses scanner requests with a 4xx",
  async (t) => {
    await assertRefusesBadRequests(t, handleRequest);
  },
);
