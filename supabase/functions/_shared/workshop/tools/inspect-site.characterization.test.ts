import { assertStrictEquals } from "jsr:@std/assert@1";
import { workshopInspectSite } from "./inspect-site.ts";
import { digestOf, recordingDb, rng } from "./recording-db.test-fixture.ts";

const PAGES = [
  `<html lang="he"><head><title>קפה</title><meta name="description" content="בית קפה">
<link rel="stylesheet" href="/a.css"><link rel="stylesheet" href="/b.css">
<style>.a{color:#0f766e} body{font-family:Heebo}</style></head>
<body><img class="logo" src="/logo.png"><h1>הקפה</h1><p>טקסט ארוך מספיק כדי להיחשב עותק של האתר.</p>
<a class="btn" href="/x">הזמינו</a><img src="/hero.jpg"></body></html>`,
  `<html><head><title>Shop</title></head><body><h2>Hello</h2></body></html>`,
  "",
];
const ADDRESSES = ["", "garden.example.com", "https://garden.example.com/"];

/** One random inspect-site call: the project, its assets, the client's site and how fetches answer. */
function scenario(seed: number) {
  const random = rng(seed);
  function pick<T>(list: Array<T>) {
    return list[Math.floor(random() * list.length)];
  }
  const payload: Record<string, unknown> = {};
  if (random() < 0.4) {
    payload.client_website = pick(ADDRESSES);
  }
  if (random() < 0.4) {
    payload.brand_book = { colors: ["#111111"], notes: pick(["", "n"]) };
  }
  if (random() < 0.3) {
    payload.logo_url = "https://stored.test/old.png";
  }
  const project =
    random() < 0.05
      ? null
      : {
          id: "item-1",
          client_id: random() < 0.5 ? "client-1" : null,
          payload,
        };
  const assets =
    random() < 0.5
      ? [
          {
            id: "a-1",
            asset_type: pick(["site", "image"]),
            url: pick(ADDRESSES),
            meta: random() < 0.5 ? { old: 1 } : null,
          },
        ]
      : [];
  const website = pick(ADDRESSES);
  const args: Record<string, unknown> = {
    item_id: random() < 0.05 ? "" : "item-1",
  };
  if (random() < 0.5) {
    args.url = pick(ADDRESSES);
  }
  if (random() < 0.6) {
    args.apply_brand = true;
  }
  return { random, pick, project, assets, website, args };
}

async function run(seed: number) {
  const { random, pick, project, assets, website, args } = scenario(seed);
  const { log, db } = recordingDb(random, (table) =>
    table === "workshop_assets"
      ? assets
      : table === "clients"
        ? { website }
        : project,
  );
  async function fetchPublic(url: string, options: unknown) {
    log.push({ fetch: url, options });
    return random() < 0.15
      ? { ok: false, error: pick(["timeout", undefined]) }
      : {
          ok: true,
          url: random() < 0.3 ? "" : url,
          bytes: new TextEncoder().encode(pick(PAGES)),
        };
  }
  async function importImage(url: string, scope: unknown) {
    log.push({ importImage: url, scope });
    return random() < 0.3
      ? pick([{}, { error: "bad logo" }])
      : { url: `https://stored.test/${url.length}.png` };
  }
  // A failed payload save throws out of the tool; the dispatcher reports it.
  const result = await workshopInspectSite({
    supabase: db,
    tenantId: "tenant-1",
    name: "workshop_inspect_site",
    args,
    assertClientAccess: async () => {},
    userId: null,
    deps:
      random() < 0.1
        ? {}
        : random() < 0.2
          ? { fetchPublic }
          : { fetchPublic, importImage },
  }).catch((error: Error) => ({ threw: error.message }));
  // The report's inspection time is the clock's.
  return JSON.parse(
    JSON.stringify({ result, log }).replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, "T"),
  );
}

Deno.test(
  "workshop_inspect_site answers and writes as before across 600 scenarios",
  async () => {
    const runs = [];
    for (let seed = 1; seed <= 600; seed++) {
      runs.push(await run(seed));
    }
    // Taken on develop's inspect-site.ts before it was split.
    assertStrictEquals(
      await digestOf(runs),
      "af52cda3b46122d06c84f53b88b0cba48400bba8993ee75600f6c56885c60d61",
    );
  },
);
