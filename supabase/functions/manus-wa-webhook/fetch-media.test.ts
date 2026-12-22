import { assertEquals } from "jsr:@std/assert@1";
import type { Fetcher } from "../_shared/carmen/whatsapp-picture/fetch.ts";
import { MANUS_GATEWAY_URL } from "../_shared/wa-gateway/line-gateway-url.ts";
import {
  fetchInboundMedia,
  inboundMediaUrlAcceptsLineApiKey,
  inboundVoiceMediaFetchAllowed,
} from "./fetch-media.ts";

const LINE_KEY = "secret-line-key";
const GATEWAY_MEDIA = `${MANUS_GATEWAY_URL}/api/v1/media/voice-1.ogg`;
const ATTACKER = "https://attacker.example.net/voice.ogg";
const ETA = "https://wa-gateway-eta.vercel.app";
const ETA_MEDIA = `${ETA}/api/v1/media/voice-2.ogg`;

const OGG = new Uint8Array([0x4f, 0x67, 0x67, 0x53]);

/** Records every fetch URL and whether the request carried X-Api-Key. */
function trackingFetch(
  answers: Record<string, (init: RequestInit) => Response>,
) {
  const calls: Array<{ url: string; apiKey: string | null }> = [];
  const fetcher: Fetcher = (url, init) => {
    const apiKey = new Headers(init.headers).get("X-Api-Key");
    calls.push({ url, apiKey });
    const answer = answers[url];
    return Promise.resolve(
      answer ? answer(init) : new Response("missing", { status: 404 }),
    );
  };
  return { fetcher, calls };
}

Deno.test(
  "refused line (no gateway): voice URL is not fetched at all",
  async () => {
    const { fetcher, calls } = trackingFetch({
      [GATEWAY_MEDIA]: () => new Response(OGG),
    });

    assertEquals(
      inboundVoiceMediaFetchAllowed(GATEWAY_MEDIA, { gateway: undefined }),
      false,
    );
    assertEquals(
      inboundVoiceMediaFetchAllowed(GATEWAY_MEDIA, { gateway: null }),
      false,
    );

    const blob = await fetchInboundMedia(
      GATEWAY_MEDIA,
      { apiKey: LINE_KEY, gateway: undefined },
      fetcher,
    );
    assertEquals(blob, null);
    assertEquals(calls.length, 0);
  },
);

Deno.test(
  "allowed line: attacker host is never requested and never gets the API key",
  async () => {
    const { fetcher, calls } = trackingFetch({
      [ATTACKER]: () => new Response("no", { status: 401 }),
    });

    assertEquals(
      inboundVoiceMediaFetchAllowed(ATTACKER, {
        gateway: MANUS_GATEWAY_URL,
      }),
      false,
    );

    const blob = await fetchInboundMedia(
      ATTACKER,
      { apiKey: LINE_KEY, gateway: MANUS_GATEWAY_URL },
      fetcher,
    );
    assertEquals(blob, null);
    assertEquals(calls.length, 0);
  },
);

Deno.test(
  "allowed line: other allowlisted origin gets anonymous retries only, never X-Api-Key",
  async () => {
    let attempts = 0;
    const { fetcher, calls } = trackingFetch({
      [ETA_MEDIA]: () => {
        attempts++;
        return new Response("denied", { status: 403 });
      },
    });

    const blob = await fetchInboundMedia(
      ETA_MEDIA,
      { apiKey: LINE_KEY, gateway: MANUS_GATEWAY_URL },
      fetcher,
    );
    assertEquals(blob, null);
    assertEquals(attempts, 1);
    assertEquals(calls, [{ url: ETA_MEDIA, apiKey: null }]);
    assertEquals(
      inboundMediaUrlAcceptsLineApiKey(ETA_MEDIA, MANUS_GATEWAY_URL),
      false,
    );
  },
);

Deno.test(
  "allowed line: media on the line gateway origin works with API key retry",
  async () => {
    let pass = 0;
    const { fetcher, calls } = trackingFetch({
      [GATEWAY_MEDIA]: (init) => {
        pass++;
        const key = new Headers(init.headers).get("X-Api-Key");
        if (pass === 1 && !key) {
          return new Response("login", { status: 401 });
        }
        if (pass === 2 && key === LINE_KEY) {
          return new Response(OGG, {
            headers: { "content-type": "audio/ogg" },
          });
        }
        return new Response("unexpected", { status: 500 });
      },
    });

    const blob = await fetchInboundMedia(
      GATEWAY_MEDIA,
      { apiKey: LINE_KEY, gateway: MANUS_GATEWAY_URL },
      fetcher,
    );
    assertEquals(blob !== null, true);
    assertEquals(new Uint8Array(await blob!.arrayBuffer()), OGG);
    assertEquals(calls.length, 2);
    assertEquals(calls[0].apiKey, null);
    assertEquals(calls[1].apiKey, LINE_KEY);
  },
);

Deno.test(
  "allowed line: private/metadata URL is rejected with zero fetches",
  async () => {
    const { fetcher, calls } = trackingFetch({});

    const blob = await fetchInboundMedia(
      "https://169.254.169.254/latest/meta-data",
      { apiKey: LINE_KEY, gateway: MANUS_GATEWAY_URL },
      fetcher,
    );
    assertEquals(blob, null);
    assertEquals(calls.length, 0);
  },
);
