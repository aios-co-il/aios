// The network a seeded transcribe-recording request meets, for
// handler.characterization.test.ts: PostgREST, Storage, Scribe, Whisper and
// the vision model. Every call is logged; multipart bodies are logged as their
// fields (file name, size and type) so the random boundary does not matter.

import {
  describeBody,
  ISO_TIME,
  scribeFor,
  verboseFor,
} from "./handler-bodies.test-fixture.ts";

export type Logged = { method: string; url: string; body: unknown };

export type World = {
  /** Storage objects by path: bytes and content type, or a missing object. */
  files: Map<string, { bytes: Uint8Array; type: string } | null>;
  /** The zoom_recordings row the service role reads, or none. */
  recording: Record<string, unknown> | null;
  /** Frame file names a folder listing returns. */
  frameNames: Array<string>;
  scribeFails: boolean;
  whisperStatus: number;
  visionName: string | null;
};

async function answer(
  world: World,
  method: string,
  url: URL,
  init?: RequestInit,
): Promise<Response> {
  const path = url.pathname;
  if (path.startsWith("/rest/v1/zoom_recordings")) {
    if (method === "GET") {
      return world.recording
        ? Response.json(world.recording)
        : Response.json(
            { code: "PGRST116", message: "0 rows", details: "", hint: null },
            { status: 406 },
          );
    }
    return Response.json([]);
  }
  if (path.startsWith("/rest/v1/")) {
    return Response.json([]);
  }
  if (path.startsWith("/storage/v1/object/list/recordings")) {
    return Response.json(world.frameNames.map((name) => ({ name })));
  }
  const at = path.indexOf("/recordings/");
  if (path.startsWith("/storage/v1/object/sign/")) {
    if (!world.files.get(decodeURIComponent(path.slice(at + 12)))) {
      return Response.json(
        { statusCode: "404", error: "not_found", message: "Object not found" },
        { status: 400 },
      );
    }
    return Response.json({ signedURL: `/object/sign/${path.slice(at + 1)}` });
  }
  if (path.startsWith("/storage/v1/object/") && at >= 0) {
    const file = world.files.get(decodeURIComponent(path.slice(at + 12)));
    if (!file) {
      return Response.json(
        { statusCode: "404", error: "not_found", message: "Object not found" },
        { status: 400 },
      );
    }
    return new Response(file.bytes as unknown as BodyInit, {
      headers: { "content-type": file.type },
    });
  }
  const form = init?.body instanceof FormData ? init.body : null;
  // Scribe v3 reads the file from its address, so there is no file field.
  const file = form?.get("file");
  const size = file instanceof File ? file.size : 0;
  if (url.hostname === "api.elevenlabs.io") {
    const source = form?.get("source_url");
    const isText =
      typeof source === "string" && isTextFile(world, new URL(source).pathname);
    return world.scribeFails || isText
      ? new Response("scribe down", { status: 500 })
      : Response.json(scribeFor(size));
  }
  if (path.endsWith("/audio/transcriptions")) {
    if (world.whisperStatus !== 200 || size === 777) {
      return Response.json(
        { error: { code: "insufficient_quota", message: "quota" } },
        { status: size === 777 ? 429 : world.whisperStatus },
      );
    }
    if (form?.get("response_format") === "verbose_json") {
      return Response.json(verboseFor(size));
    }
    return Response.json({ text: size % 9 === 0 ? "" : `plain${size}` });
  }
  if (path.endsWith("/chat/completions")) {
    const content = JSON.stringify({ name: world.visionName });
    return Response.json({ choices: [{ message: { content } }] });
  }
  return Response.json({});
}

/** Whether a signed address points at a text file, which Scribe refuses. */
function isTextFile(world: World, signedPath: string): boolean {
  const path = signedPath.slice(signedPath.indexOf("/recordings/") + 12);
  return world.files.get(decodeURIComponent(path))?.type === "text/html";
}

/** Replaces global fetch with the world; restore() puts it back. */
export function recordWorld(world: World): {
  calls: Array<Logged>;
  restore(): void;
} {
  const original = globalThis.fetch;
  const calls: Array<Logged> = [];
  globalThis.fetch = async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    const request = input instanceof Request ? input : null;
    const method = (init?.method ?? request?.method ?? "GET").toUpperCase();
    const url = new URL(request ? request.url : String(input));
    const entry: Logged = {
      method,
      url: decodeURIComponent(url.href).replace(ISO_TIME, "<time>"),
      body: null,
    };
    calls.push(entry);
    entry.body = await describeBody(
      init ?? (request ? { body: await request.text() } : undefined),
    );
    return await answer(world, method, url, init);
  };
  return {
    calls,
    restore() {
      globalThis.fetch = original;
    },
  };
}
