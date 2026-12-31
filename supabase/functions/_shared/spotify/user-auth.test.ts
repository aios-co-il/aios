import { assertEquals } from "jsr:@std/assert@1";
import { readState, signState } from "./user-auth.ts";
import { pickDevice, toSpotifyUri } from "./player.ts";

const owner = { userId: "u1", tenantId: "t1", nonce: "n1" };

Deno.test(
  "a signed state names its user, org and nonce until it expires",
  async () => {
    const state = await signState("secret", owner, 1_000);
    assertEquals(await readState("secret", state, 2_000), owner);
    assertEquals(await readState("secret", state, 1_000 + 15 * 60_000), null);
  },
);

Deno.test(
  "a state signed with another secret or changed is refused",
  async () => {
    const state = await signState("secret", owner, 1_000);
    assertEquals(await readState("other", state, 2_000), null);
    const [, mac] = state.split(".");
    const forged = `${btoa(JSON.stringify({ u: "u2", t: "t1", n: "n1", e: 9e15 }))}.${mac}`;
    assertEquals(await readState("secret", forged, 2_000), null);
    assertEquals(await readState("secret", "junk", 2_000), null);
  },
);

Deno.test("a state without a nonce is refused", async () => {
  const state = await signState("secret", { ...owner, nonce: "" }, 1_000);
  assertEquals(await readState("secret", state, 2_000), null);
});

Deno.test("Spotify links become URIs and other links do not", () => {
  const id = "4rOoJ6Egrf8K2IrywzwOMk";
  assertEquals(
    toSpotifyUri(`https://open.spotify.com/episode/${id}?si=x`),
    `spotify:episode:${id}`,
  );
  assertEquals(
    toSpotifyUri(`https://open.spotify.com/intl-he/show/${id}`),
    `spotify:show:${id}`,
  );
  assertEquals(toSpotifyUri(`spotify:track:${id}`), `spotify:track:${id}`);
  assertEquals(toSpotifyUri(`https://evil.example/episode/${id}`), null);
});

Deno.test(
  "the device is the named one, else the active one, else the only one or a phone",
  () => {
    const phone = {
      id: "p",
      name: "iPhone של דוד",
      type: "Smartphone",
      is_active: false,
    };
    const mac = { id: "m", name: "MacBook", type: "Computer", is_active: true };
    assertEquals(pickDevice([phone, mac], "iphone"), phone);
    assertEquals(pickDevice([phone, mac], ""), mac);
    assertEquals(pickDevice([phone], ""), phone);
    assertEquals(pickDevice([{ ...mac, is_active: false }, phone], ""), phone);
    const idleMac = { ...mac, is_active: false };
    assertEquals(pickDevice([idleMac, { ...idleMac, id: "m2" }], ""), null);
    assertEquals(pickDevice([idleMac, phone], "רמקול"), null);
  },
);
