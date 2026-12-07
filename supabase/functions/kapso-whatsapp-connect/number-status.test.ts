// isConnected: only numbers Kapso reports as connected are saved.
import { assertEquals } from "jsr:@std/assert@1";
import { isConnected } from "./number-status.ts";

Deno.test("connected, or without a status, counts as connected", () => {
  assertEquals(isConnected({ status: "CONNECTED" }), true);
  assertEquals(isConnected({ status: "connected" }), true);
  assertEquals(isConnected({ status: null }), true);
});

Deno.test("any other status is not connected", () => {
  assertEquals(isConnected({ status: "DISCONNECTED" }), false);
  assertEquals(isConnected({ status: "PENDING" }), false);
});
