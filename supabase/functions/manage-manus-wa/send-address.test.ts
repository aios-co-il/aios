import { assertEquals } from "jsr:@std/assert@1";
import { sendAddress } from "./send-address.ts";

Deno.test("a group id goes to the gateway unchanged", () => {
  assertEquals(
    sendAddress("120363413246972906@g.us"),
    "120363413246972906@g.us",
  );
  assertEquals(
    sendAddress(" 972501234567-1600000000@g.us "),
    "972501234567-1600000000@g.us",
  );
});

Deno.test("a phone gets the country code", () => {
  assertEquals(sendAddress("050-123-4567"), "972501234567");
  assertEquals(sendAddress("+972501234567"), "972501234567");
  assertEquals(sendAddress("00972501234567"), "972501234567");
  assertEquals(sendAddress("2025550100", "1"), "12025550100");
});
