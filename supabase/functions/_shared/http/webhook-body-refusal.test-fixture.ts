// Sends the calls a scanner makes (a bare GET, an empty POST) to a webhook
// handler and checks each is refused with a 4xx before any database call.
import { assertEquals } from "jsr:@std/assert@1";

import { callServedHandler } from "../client-send/served-handler.ts";

type Handler = (request: Request) => Response | Promise<Response>;

/** Steps asserting GET → 405 and empty or non-JSON POST → 400, no DB call. */
export async function assertRefusesBadRequests(
  t: Deno.TestContext,
  handler: Handler,
): Promise<void> {
  for (const [name, method, body, status] of [
    ["a GET", "GET", undefined, 405],
    ["an empty POST", "POST", "", 400],
    ["a POST that is not JSON", "POST", "{not json", 400],
  ] as const) {
    await t.step(`refuses ${name} with ${status}`, async () => {
      const request = new Request("http://fn.test/webhook", { method, body });

      const { response, rest, provider } = await callServedHandler(
        handler,
        request,
        {},
        null,
      );

      assertEquals(response.status, status);
      assertEquals(rest, []);
      assertEquals(provider, []);
    });
  }
}
