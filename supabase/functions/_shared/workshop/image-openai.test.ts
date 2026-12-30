import { assertMatch, assertStrictEquals } from "jsr:@std/assert@1";
import { viaOpenAi } from "./image-openai.ts";
import { generateStill } from "./image-providers.ts";

const png = Uint8Array.from([137, 80, 78, 71]);
const b64 = btoa(String.fromCharCode(...png));
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

Deno.test(
  "OpenAI with references uses the edits endpoint with the pictures attached",
  async () => {
    const ref = { bytes: Uint8Array.from([255, 216, 1]), mime: "image/jpeg" };
    let url = "";
    let form: FormData | null = null;
    const made = await generateStill(
      { openai: "k" },
      "a cat",
      "9:16",
      {
        fetchImpl: (async (u: string, init: RequestInit) => {
          url = u;
          form = init.body as FormData;
          return json({ data: [{ b64_json: b64 }] });
        }) as typeof fetch,
      },
      [ref],
    );
    assertStrictEquals(made.provider, "openai");
    assertMatch(url, /images\/edits$/);
    assertStrictEquals(form!.getAll("image[]").length, 1);
    assertStrictEquals(form!.get("size"), "1024x1536");
  },
);

Deno.test(
  "OpenAI is asked for a transparent background when the caller wants a cut-out",
  async () => {
    const bodies: Array<unknown> = [];
    const fetchImpl = ((_url: string, init: RequestInit) => {
      bodies.push(init.body);
      return Promise.resolve(json({ data: [{ b64_json: b64 }] }));
    }) as typeof fetch;
    const reference = { bytes: png, mime: "image/png" };

    await viaOpenAi("k", "a hero", "1:1", fetchImpl, [], "transparent");
    await viaOpenAi(
      "k",
      "a hero",
      "1:1",
      fetchImpl,
      [reference],
      "transparent",
    );

    const generation = JSON.parse(String(bodies[0]));
    assertStrictEquals(generation.background, "transparent");
    assertStrictEquals(generation.output_format, "png");
    const edit = bodies[1] as FormData;
    assertStrictEquals(edit.get("background"), "transparent");
    assertStrictEquals(edit.get("output_format"), "png");
  },
);
