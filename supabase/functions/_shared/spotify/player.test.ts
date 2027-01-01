import { assertEquals } from "jsr:@std/assert@1";
import { findDevice } from "./player.ts";

const mac = { id: "d1", name: "Mac", type: "Computer", is_active: false };
const phone = { id: "d2", name: "S25", type: "Smartphone", is_active: false };

/** Looks for a device where each read of Spotify's list gives that read's devices. */
async function found(devices: (read: number) => Array<unknown>, wanted = "") {
  let reads = 0;
  function fetcher() {
    return Promise.resolve(Response.json({ devices: devices(++reads) }));
  }
  const { target } = await findDevice("token", wanted, fetcher, 0);
  return { id: target?.id ?? null, reads };
}

Deno.test("it waits for a phone that is still opening Spotify", async () => {
  assertEquals(await found((read) => (read < 5 ? [] : [phone])), {
    id: "d2",
    reads: 5,
  });
});

Deno.test("the phone that is opening wins over an idle computer", async () => {
  assertEquals(await found((read) => (read < 3 ? [mac] : [mac, phone])), {
    id: "d2",
    reads: 3,
  });
  assertEquals(await found(() => [mac]), { id: "d1", reads: 4 });
});

Deno.test("a playing or a named device is used at once", async () => {
  assertEquals(await found(() => [{ ...mac, is_active: true }, phone]), {
    id: "d1",
    reads: 1,
  });
  assertEquals(await found(() => [mac], "mac"), { id: "d1", reads: 1 });
});

Deno.test("with no device it gives up after about twelve seconds", async () => {
  assertEquals(await found(() => []), { id: null, reads: 7 });
});
