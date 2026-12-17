import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  interpretWaSendResponse,
  postWaSend,
} from "../whatsapp/send-result.ts";
import {
  LineGatewayConfigError,
  resolveLineGatewayUrl,
} from "./line-gateway-url.ts";

const AIOS_GATEWAY = "https://wa-gateway-eta.vercel.app";

Deno.test(
  "e2e: inbound misconfig blocks resolve; outbound 422 with trace header",
  async () => {
    assertEquals(
      (() => {
        try {
          resolveLineGatewayUrl({ gateway_url: AIOS_GATEWAY }, {});
          return false;
        } catch (e) {
          return e instanceof LineGatewayConfigError;
        }
      })(),
      true,
    );

    let seenTrace = "";
    const outcome = await postWaSend({
      fetchImpl: (_url, init) => {
        seenTrace = String(
          (init?.headers as Record<string, string>)["X-Wa-Trace-Id"] ?? "",
        );
        return Promise.resolve(
          new Response(
            JSON.stringify({
              success: false,
              error: "gateway_url_misconfigured",
              code: "gateway_url_host_not_allowed",
            }),
            { status: 422 },
          ),
        );
      },
      supabaseUrl: "https://example.test",
      serviceRoleKey: "svc",
      functionName: "send-manus-wa-message",
      sendKind: "carmen",
      body: { waTraceId: "msg-inbound-1", message: "hi" },
    });
    assertEquals(seenTrace, "msg-inbound-1");
    assertEquals(outcome.status, "failed");
    assertEquals(outcome.error, "gateway_url_misconfigured");
  },
);
