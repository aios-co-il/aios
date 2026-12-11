// Meta Graph answers and Supabase row sets for the carmen-fb-tools
// characterization scenarios.
import type { GraphAnswer } from "./characterization-network.test-fixture.ts";

type Graph = {
  graphGet: (p: string) => GraphAnswer;
  graphPost: (p: string, n: number) => GraphAnswer;
};

const AD = {
  id: "ad1",
  name: "Src",
  adset_id: "as1",
  campaign_id: "c1",
  account_id: "act_9",
  creative: {
    id: "cr1",
    name: "Cr",
    object_story_spec: { page_id: "p", link_data: { message: "m", name: "h" } },
  },
};
const AD_FEED = {
  ...AD,
  creative: {
    id: "cr2",
    asset_feed_spec: { bodies: [{ text: "b" }], titles: [{ text: "t" }] },
  },
};
const LEAD_AD = (p: string) => ({
  id: p.split("?")[0],
  account_id: "9",
  name: "n",
  creative: {
    id: "cr1",
    object_story_spec: {
      page_id: "p",
      link_data: {
        call_to_action: {
          type: "SIGN_UP",
          value: { lead_gen_form_id: "f0" },
        },
      },
    },
  },
});

function okGet(p: string): GraphAnswer {
  if (p.startsWith("ad1")) {
    return { b: AD };
  }
  if (p.startsWith("ad2")) {
    return { b: AD_FEED };
  }
  if (p.startsWith("ad3")) {
    return { b: { ...AD, creative: {} } };
  }
  if (p.startsWith("ad4")) {
    return { b: { ...AD, creative: { id: "x" } } };
  }
  if (p.startsWith("ad5")) {
    return { b: { id: "ad5" } };
  }
  return { b: LEAD_AD(p) };
}
const odd = { s: 400, b: { error: { message: "odd" } } };

export const GRAPH_SETS: Record<string, Graph> = {
  ok: {
    graphGet: okGet,
    graphPost: (p, n) => ({
      b: p.endsWith("adimages")
        ? { images: { a: { hash: "h1" } } }
        : { id: `new${n}` },
    }),
  },
  postErr: {
    graphGet: okGet,
    graphPost: () => ({ s: 400, b: { error: { message: "nope", code: 100 } } }),
  },
  getErr: {
    graphGet: () => ({ s: 400, b: { error: { message: "gone", code: 803 } } }),
    graphPost: (_p, n) => ({ b: { id: `new${n}` } }),
  },
  alt: {
    graphGet: okGet,
    graphPost: (_p, n) => (n % 2 ? { b: { id: `new${n}` } } : odd),
  },
  alt2: {
    graphGet: okGet,
    graphPost: (_p, n) =>
      n % 3 === 0
        ? { b: { id: `new${n}` } }
        : n === 1
          ? { b: { id: "c" } }
          : odd,
  },
};

export const BASE: Record<string, unknown> = {
  "GET tenant_integrations": [
    { api_key: "tok", shared_from_integration_id: null },
  ],
  "GET clients": [{ tenant_id: "t1", meta_ads_account_id: "act_123" }],
  "GET marketing_media_library": (u: URL) =>
    u.searchParams.get("select") === "usage_count"
      ? [{ usage_count: 2 }]
      : [{ bucket_path: "p.jpg", mime_type: "image/png" }],
};

export const DATA_SETS: Record<string, Record<string, unknown>> = {
  base: BASE,
  video: {
    ...BASE,
    "GET marketing_media_library": [
      { bucket_path: "v.mp4", mime_type: "video/mp4", usage_count: null },
    ],
  },
  noAcct: {
    ...BASE,
    "GET clients": [{ tenant_id: "t1" }],
    "GET crm_tables": [{ integration_settings: { ad_account_id: "act_77" } }],
  },
  noAcctAtAll: { ...BASE, "GET clients": [{ tenant_id: "t1" }] },
  shared: {
    ...BASE,
    "GET tenant_integrations": (u: URL) =>
      u.searchParams.get("id")
        ? [{ api_key: "src" }]
        : [{ api_key: null, shared_from_integration_id: "i0" }],
  },
  noToken: { ...BASE, "GET tenant_integrations": [] },
  noMedia: { ...BASE, "GET marketing_media_library": [] },
  pdf: {
    ...BASE,
    "GET marketing_media_library": [
      { bucket_path: "d.pdf", mime_type: "application/pdf" },
    ],
  },
};
