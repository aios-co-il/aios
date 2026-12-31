import {
  assertEquals,
  assertRejects,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import { SERVER_INSTRUCTIONS } from "./instructions.ts";
import {
  callMediaLibraryTool,
  MEDIA_LIBRARY_TOOLS,
} from "./media-library-tools.ts";

const CALLER = { tenantId: "t1", userId: "u1" };
const MEDIA_ID = "3f0e8a52-6a57-4d0b-9f6e-0d8b2b1f7c11";

type Options = {
  owner?: number | null;
  contentType?: string;
  size?: number;
  addError?: string;
  /** Another call makes the same copy first, so this one's copy is refused. */
  copyRace?: boolean;
  media?: { tenant_id: string; bucket_path: string };
};

/** A library of gateway user 7: storage by bucket and path, one client file and the RPCs. */
function library(options: Options = {}) {
  const { owner = 7, contentType = "video/mp4", size = 5 } = options;
  const stored = new Set<string>();
  if (options.media) {
    stored.add("carmen-media/" + options.media.bucket_path);
  }
  const added: Array<Record<string, unknown>> = [];
  const copies: Array<Array<unknown>> = [];
  const sb = {
    storage: {
      from: (bucket: string) => ({
        createSignedUploadUrl: (path: string) => {
          stored.add(`${bucket}/${path}`);
          return Promise.resolve({
            data: { signedUrl: `https://p.supabase.co/${bucket}/${path}` },
            error: null,
          });
        },
        exists: (path: string) =>
          Promise.resolve({ data: stored.has(`${bucket}/${path}`) }),
        copy: (
          from: string,
          to: string,
          target: { destinationBucket: string },
        ) => {
          copies.push([bucket, from, target]);
          stored.add(`${target.destinationBucket}/${to}`);
          return Promise.resolve(
            options.copyRace
              ? { data: null, error: { message: "already exists" } }
              : { data: {}, error: null },
          );
        },
        remove: (paths: Array<string>) => {
          for (const path of paths) {
            stored.delete(`${bucket}/${path}`);
          }
          return Promise.resolve({ data: [], error: null });
        },
        info: (path: string) =>
          Promise.resolve(
            stored.has(`${bucket}/${path}`)
              ? { data: { size, contentType }, error: null }
              : { data: null, error: { message: "not found" } },
          ),
        getPublicUrl: (path: string) => ({
          data: { publicUrl: `https://p.supabase.co/public/${bucket}/${path}` },
        }),
      }),
    },
    from: () => {
      const asked: Record<string, unknown> = {};
      const query = {
        select: () => query,
        eq: (column: string, value: unknown) => {
          asked[column] = value;
          return query;
        },
        maybeSingle: () =>
          Promise.resolve({
            data:
              options.media && options.media.tenant_id === asked.tenant_id
                ? options.media
                : null,
            error: null,
          }),
      };
      return query;
    },
    rpc: (fn: string, args: Record<string, unknown>) => {
      if (fn === "wa_gateway_media_owner") {
        return Promise.resolve({ data: owner, error: null });
      }
      if (options.addError) {
        return Promise.resolve({
          data: null,
          error: { message: options.addError },
        });
      }
      added.push(args);
      return Promise.resolve({ data: 1, error: null });
    },
  };
  function call(name: string, args: Record<string, unknown>) {
    return callMediaLibraryTool(sb as never, CALLER, name, args);
  }
  return { call, added, copies, stored };
}

/** Takes an upload link for one name and returns its path. */
async function uploadedPath(
  call: ReturnType<typeof library>["call"],
  name: string,
): Promise<string> {
  const { files } = (await call("get_media_library_upload_links", {
    file_names: [name],
  })) as { files: Array<{ path: string }> };
  return files[0].path;
}

Deno.test("an uploaded file is listed with its public link", async () => {
  const { call, added } = library();
  const path = await uploadedPath(call, "מימי clip.mp4");
  const result = (await call("add_to_media_library", {
    path,
    name: "סרטון מימי",
  })) as { url: string };

  assertEquals(path.startsWith("media/7/"), true);
  assertEquals(
    result.url,
    `https://p.supabase.co/public/wa-gateway-media/${path}`,
  );
  assertEquals(added[0].p_auth_user_id, "u1");
  assertEquals(added[0].p_tenant_id, "t1");
  assertEquals(added[0].p_name, "סרטון מימי");
  assertEquals(added[0].p_file_key, path);
});

Deno.test("a client's file is copied once and keeps its link", async () => {
  const bucket_path = "t1/clients/c/1-a.mp4";
  const { call, copies } = library({ media: { tenant_id: "t1", bucket_path } });
  const first = await call("add_to_media_library", { media_id: MEDIA_ID });
  const second = await call("add_to_media_library", { media_id: MEDIA_ID });

  assertEquals(second, first);
  assertEquals(copies, [
    ["carmen-media", bucket_path, { destinationBucket: "wa-gateway-media" }],
  ]);
});

Deno.test("another org's client file is refused and not copied", async () => {
  const { call, copies, added } = library({
    media: { tenant_id: "t2", bucket_path: "t2/clients/c/1-a.mp4" },
  });
  await assertRejects(
    () => call("add_to_media_library", { media_id: MEDIA_ID }),
    Error,
    "no such client media",
  );
  assertEquals([copies, added], [[], []]);
});

Deno.test("a client's file of a wrong type never becomes public", async () => {
  const media = { tenant_id: "t1", bucket_path: "t1/clients/c/1-a.mp4" };
  const { call, copies } = library({ media, contentType: "text/html" });
  await assertRejects(() =>
    call("add_to_media_library", { media_id: MEDIA_ID }),
  );
  assertEquals(copies, []);
});

Deno.test("a copy that could not be listed is taken out again", async () => {
  const media = { tenant_id: "t1", bucket_path: "t1/clients/c/1-a.mp4" };
  const { call, stored } = library({ media, addError: "down" });
  await assertRejects(
    () => call("add_to_media_library", { media_id: MEDIA_ID }),
    Error,
    "not added",
  );
  assertEquals([...stored], ["carmen-media/t1/clients/c/1-a.mp4"]);
});

Deno.test("a copy another call made meanwhile is used", async () => {
  const media = { tenant_id: "t1", bucket_path: "t1/clients/c/1-a.mp4" };
  const { call, added } = library({ media, copyRace: true });
  await call("add_to_media_library", { media_id: MEDIA_ID });
  assertEquals(added[0].p_file_key, `media/7/${MEDIA_ID}/1-a.mp4`);
});

Deno.test("a client's picture stored as image/jpg is taken", async () => {
  const media = { tenant_id: "t1", bucket_path: "t1/clients/c/1-a.jpg" };
  const { call, added } = library({ media, contentType: "image/jpg" });
  await call("add_to_media_library", { media_id: MEDIA_ID });
  assertEquals(added[0].p_mime_type, "image/jpeg");
});

Deno.test("a path from a long name is accepted back", async () => {
  const { call } = library();
  const path = await uploadedPath(call, `${"a".repeat(59)} final.mp4`);
  await call("add_to_media_library", { path });
});

Deno.test("a path outside the caller's folder is refused", async () => {
  const { call, added } = library();
  for (const path of [
    `media/8/${MEDIA_ID}/a.mp4`,
    `media/7/${MEDIA_ID}/../a.mp4`,
    "media/7/a.mp4",
  ]) {
    await assertRejects(
      () => call("add_to_media_library", { path }),
      Error,
      "path must be",
    );
  }
  assertEquals(added, []);
});

Deno.test("a file stored as another type, or empty, gets no link", async () => {
  for (const options of [{ contentType: "text/html" }, { size: 0 }]) {
    const { call, added } = library(options);
    const path = await uploadedPath(call, "a.mp4");
    await assertRejects(() => call("add_to_media_library", { path }));
    assertEquals(added, []);
  }
});

Deno.test("a wrong name, count or source is refused", async () => {
  const { call } = library();
  for (const file_names of [undefined, [], Array(7).fill("a.png"), ["a.svg"]]) {
    await assertRejects(() =>
      call("get_media_library_upload_links", { file_names }),
    );
  }
  await assertRejects(() => call("add_to_media_library", {}));
  await assertRejects(() =>
    call("add_to_media_library", { path: "a", media_id: MEDIA_ID }),
  );
});

Deno.test("a login with no gateway user is told so", async () => {
  const { call } = library({ owner: null });
  await assertRejects(
    () => call("get_media_library_upload_links", { file_names: ["a.png"] }),
    Error,
    "never signed in",
  );
});

Deno.test("the instructions name the media library tools", () => {
  for (const { name } of MEDIA_LIBRARY_TOOLS) {
    assertStringIncludes(SERVER_INSTRUCTIONS, name);
  }
});
