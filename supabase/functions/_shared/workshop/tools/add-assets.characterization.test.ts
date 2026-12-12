import { assertStrictEquals } from "jsr:@std/assert@1";
import { workshopAddAssets } from "./add-assets.ts";

/** Small seeded generator, so every run builds the same scenarios. */
function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

/** A Supabase stand-in that logs every call with its arguments and fails the writes a scenario picks. */
function recordingDb(random: () => number, existing: Array<unknown>) {
  const log: Array<unknown> = [];
  let writes = 0;
  const failWrites = new Set([0, 1, 2, 3, 4, 5].filter(() => random() < 0.2));
  function from(table: string) {
    const steps: Array<unknown> = [];
    let op = "select";
    function answer() {
      log.push({ table, op, steps });
      if (op === "select" && table === "workshop_assets") {
        return { data: existing, error: null };
      }
      if (op === "select") {
        return {
          data: { id: "item-1", client_id: null, payload: { title: "p" } },
          error: null,
        };
      }
      const index = writes++;
      return failWrites.has(index)
        ? { data: null, error: { message: `write ${index} failed` } }
        : { data: { id: `${table}-${index}` }, error: null };
    }
    const builder: Record<string, unknown> = {};
    for (const name of ["select", "eq", "in", "order", "match", "limit"]) {
      builder[name] = (...args: Array<unknown>) => {
        steps.push([name, ...args]);
        return builder;
      };
    }
    for (const name of ["insert", "update", "upsert", "delete"]) {
      builder[name] = (...args: Array<unknown>) => {
        op = name;
        steps.push([name, ...args]);
        return builder;
      };
    }
    builder.single = () => Promise.resolve(answer());
    builder.maybeSingle = () => Promise.resolve(answer());
    builder.then = (resolve: (value: unknown) => unknown) => resolve(answer());
    return builder;
  }
  return {
    log,
    db: { from, rpc: () => Promise.resolve({ data: null, error: null }) },
  };
}

const URLS = [
  "https://site.example/a.jpg",
  "https://site.example/b.png",
  "https://files.test/known.png",
  "ftp://x/y.png",
  "not a link",
  "",
];
const KINDS = ["image", "image", "link", "text", "video", ""];

/** One random add-assets call: its assets, the project's existing assets and how imports answer. */
function scenario(seed: number) {
  const random = rng(seed);
  function pick<T>(list: Array<T>) {
    return list[Math.floor(random() * list.length)];
  }
  const existing = [0, 1, 2]
    .filter(() => random() < 0.5)
    .map((index) => ({
      id: `a-${index}`,
      asset_type: index === 2 ? "link" : "image",
      url: pick(URLS),
      use_as_reference: random() < 0.5,
    }));
  const count = Math.floor(random() * 10);
  const assets = Array.from({ length: count }, () => ({
    kind: pick(KINDS),
    url: pick(URLS),
    ...(random() < 0.5 ? { title: pick(["", "כותרת", " x "]) } : {}),
    ...(random() < 0.5 ? { text: pick(["", "טקסט", "  "]) } : {}),
    ...(random() < 0.4 ? { use_as_reference: true } : {}),
    ...(random() < 0.2 ? { use_as_logo: true } : {}),
  }));
  const item = random() < 0.1 ? "" : "item-1";
  const imports = random() < 0.15 ? "none" : "some";
  return { random, existing, assets, item, imports };
}

async function run(seed: number) {
  const { random, existing, assets, item, imports } = scenario(seed);
  const { log, db } = recordingDb(random, existing);
  const result = await workshopAddAssets({
    supabase: db,
    tenantId: "tenant-1",
    name: "workshop_add_assets",
    args: { item_id: item, ...(random() < 0.05 ? {} : { assets }) },
    assertClientAccess: async () => {},
    userId: null,
    deps:
      imports === "none"
        ? {}
        : {
            importImage: async (url: string, scope: unknown) => {
              log.push({ importImage: url, scope });
              return random() < 0.3
                ? random() < 0.5
                  ? {}
                  : { error: "bad picture" }
                : {
                    url: `https://stored.test/${url.length}`,
                    path: random() < 0.5 ? `p/${url.length}` : undefined,
                  };
            },
          },
  });
  return { result, log };
}

/** sha256 of every scenario's result and calls. */
async function digestOf(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

Deno.test(
  "workshop_add_assets answers and writes as before across 600 scenarios",
  async () => {
    const runs = [];
    for (let seed = 1; seed <= 600; seed++) {
      runs.push(await run(seed));
    }
    // Taken on develop's add-assets.ts before it was split.
    assertStrictEquals(
      await digestOf(runs),
      "9eb9be78581c622de68986e97063f4f05569003279b989c50618849387cba687",
    );
  },
);
