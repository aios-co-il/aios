import type { Answer } from "./characterization-network.test-fixture.ts";

// Seeded DataForSEO and SerpAPI answers for the serpapi-search
// characterization scenarios, one per keyword the request can search.

type Seeded = {
  random: () => number;
  pick: <T>(list: ReadonlyArray<T>) => T;
  chance: (p: number) => boolean;
};

const DOMAINS = [
  "example.co.il",
  "www.example.co.il",
  "other.com",
  "Example.co.il",
  undefined,
];
const ITEM_TYPES = [
  "organic",
  "organic",
  "organic",
  "featured_snippet",
  "knowledge_graph",
  "local_pack",
  "shopping",
  "people_also_ask",
  "video",
  "images",
];

const DFS = "api.dataforseo.com";
const LIVE = "/v3/serp/google/organic/live/advanced";

/** Provider answers for the account test and for each keyword. */
export function providerAnswers(r: Seeded, keywords: Array<string>) {
  const answers: Record<string, Answer> = {
    [`${DFS} /v3/appendix/user_data`]: r.chance(0.2)
      ? { s: 401, b: { status_message: "bad" } }
      : {
          s: 200,
          b: {
            status_code: r.pick([20000, 40100]),
            tasks: [
              {
                result: [{ money: { balance: r.pick([12.5, 0, undefined]) } }],
              },
            ],
          },
        },
    "serpapi.com /search.json test": r.chance(0.2)
      ? { s: 401, b: { error: "bad key" } }
      : { s: 200, b: { search_metadata: {} } },
  };
  for (const keyword of keywords) {
    answers[`${DFS} ${LIVE} ${keyword}`] = dataForSeoAnswer(r);
    answers[`serpapi.com /search.json ${keyword}`] = serpApiAnswer(r);
  }
  return answers;
}

/** One DataForSEO live SERP answer: an error, a status error or items. */
function dataForSeoAnswer(r: Seeded): Answer {
  if (r.chance(0.1)) {
    return r.chance(0.5)
      ? {
          s: 500,
          b: "upstream exploded with a long message ".repeat(5),
          text: true,
        }
      : { s: 402, b: { status_message: "Payment required" } };
  }
  if (r.chance(0.1)) {
    return {
      s: 200,
      b: { status_code: 40501, status_message: r.pick(["Invalid", undefined]) },
    };
  }
  const items = Array.from({ length: Math.floor(r.random() * 14) }, (_, i) => ({
    type: r.pick(ITEM_TYPES),
    domain: r.pick(DOMAINS),
    rank_group: i + 1,
    url: `https://site${i}.test/p`,
    title: `t${i}`,
  }));
  return {
    s: 200,
    b: {
      status_code: 20000,
      tasks: [
        {
          result: r.chance(0.1)
            ? []
            : [{ items, se_results_count: 1000 + items.length }],
        },
      ],
    },
  };
}

/** One SerpAPI answer: an error or organic results with SERP features. */
function serpApiAnswer(r: Seeded): Answer {
  if (r.chance(0.1)) {
    return { s: 429, b: { error: "rate limited" } };
  }
  const links = [
    "https://www.example.co.il/a",
    "https://other.com/x",
    "http://Example.co.il",
    undefined,
  ];
  const organic = Array.from(
    { length: Math.floor(r.random() * 13) },
    (_, i) => ({
      link: r.pick(links),
      title: `t${i}`,
    }),
  );
  const feature = () => (r.chance(0.3) ? [{}] : undefined);
  return {
    s: 200,
    b: {
      organic_results: r.chance(0.1) ? undefined : organic,
      answer_box: r.chance(0.3) ? {} : undefined,
      knowledge_graph: r.chance(0.3) ? {} : undefined,
      local_results: feature(),
      shopping_results: feature(),
      related_questions: feature(),
      inline_videos: feature(),
      inline_images: feature(),
      search_information: r.chance(0.7) ? { total_results: 12345 } : undefined,
    },
  };
}
