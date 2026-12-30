import { assertEquals } from "jsr:@std/assert@1";

import { pacedLineKey } from "./paced-line.ts";

const GREEN = "https://api.green-api.com/waInstance1101";
const HOSTED = "https://example.manus.space/api/v1/instances/abc/send";

Deno.test(
  "names the line of every unofficial send without its own queue",
  () => {
    for (const [url, line] of [
      [`${GREEN}/sendMessage/token`, "green_api:1101"],
      [`${GREEN}/sendFileByUrl/token`, "green_api:1101"],
      [
        "https://1101.media.greenapi.com/waInstance1101/sendFileByUpload/token",
        "green_api:1101",
      ],
      [`${HOSTED}/text`, "hosted_gateway:abc"],
      [`${HOSTED}/file`, "hosted_gateway:abc"],
    ]) {
      assertEquals(pacedLineKey(url, "POST"), line, url);
    }
  },
);

Deno.test("leaves every other call alone", () => {
  for (const url of [
    `${GREEN}/getStateInstance/token`,
    `${GREEN}/setSettings/token`,
    `${HOSTED}/reaction`,
    // Our gateway: its worker keeps the gap.
    "https://wa.example.com/api/v1/instances/abc/send/text",
    // The official Cloud API may send at once.
    "https://graph.facebook.com/v21.0/123/messages",
    "/relative",
  ]) {
    assertEquals(pacedLineKey(url, "POST"), null, url);
  }
  assertEquals(pacedLineKey(`${GREEN}/sendMessage/token`, "GET"), null);
});
