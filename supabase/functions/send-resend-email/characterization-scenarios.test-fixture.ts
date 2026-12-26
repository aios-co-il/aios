// Seeded request bodies and env for send-resend-email characterization.

export type Scenario = {
  name: string;
  method?: "OPTIONS";
  auth?: string | null;
  env: {
    RESEND_API_KEY: string | null;
    SUPABASE_URL: string;
    RESEND_FROM_EMAIL?: string | null;
    RESEND_FROM_NAME?: string | null;
  };
  body?: unknown;
  rawBody?: string;
  resendStatus: number;
  resendJson: unknown;
};

const SUPABASE = "http://db.test";
const ALLOWED_PREFIX = `${SUPABASE}/storage/v1/object/public/broadcast-media/`;

function rng(seed: number) {
  let state = Math.imul(seed + 1, 2654435761) >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function pick<T>(random: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(random() * list.length)];
}

const SUBJECTS = ["Hi", "בדיקה", "Report {month}", ""];
const HTMLS = ["<p>ok</p>", undefined, "<b>x</b>"];
const TEXTS = ["plain", undefined, ""];
const TOS = ["a@b.co", ["x@y.co", "z@w.co"], undefined];
const ATTACHMENTS = [
  undefined,
  [],
  [{ filename: "a.pdf", content: "YQ==", contentType: "application/pdf" }],
  [{ filename: "pic.png", path: `${ALLOWED_PREFIX}tenant/file.png` }],
  [{ filename: "bad.png", path: "https://evil.example/steal" }],
];

/** `count` deterministic scenarios across the input grid. */
export function scenarios(count: number): Array<Scenario> {
  return Array.from({ length: count }, (_, seed) => {
    const random = rng(seed);
    if (seed % 17 === 0) {
      return {
        name: `opt-${seed}`,
        method: "OPTIONS",
        env: { RESEND_API_KEY: "rk_test", SUPABASE_URL: SUPABASE },
        resendStatus: 200,
        resendJson: { id: "never" },
      };
    }
    if (seed % 23 === 0) {
      return {
        name: `bad-json-${seed}`,
        auth: "Bearer user-jwt",
        env: { RESEND_API_KEY: "rk_test", SUPABASE_URL: SUPABASE },
        rawBody: "{not-json",
        resendStatus: 200,
        resendJson: { id: "never" },
      };
    }
    const hasKey = seed % 5 !== 0;
    const hasAuth = seed % 7 !== 0;
    const resendOk = seed % 11 !== 0;
    return {
      name: `send-${seed}`,
      auth: hasAuth ? "Bearer svc" : null,
      env: {
        RESEND_API_KEY: hasKey ? `rk_${seed}` : null,
        SUPABASE_URL: SUPABASE,
        RESEND_FROM_EMAIL: seed % 3 === 0 ? null : "from@aios.co.il",
        RESEND_FROM_NAME: seed % 4 === 0 ? null : "AIOS",
      },
      body: {
        to: pick(random, TOS as ReadonlyArray<unknown>),
        subject: pick(random, SUBJECTS),
        html: pick(random, HTMLS),
        text: pick(random, TEXTS),
        fromEmail: seed % 6 === 0 ? "custom@aios.co.il" : undefined,
        fromName: seed % 8 === 0 ? "Custom" : undefined,
        replyTo: seed % 9 === 0 ? "reply@aios.co.il" : undefined,
        headers: seed % 10 === 0 ? { "X-Test": String(seed) } : undefined,
        tags:
          seed % 12 === 0 ? [{ name: "n", value: String(seed) }] : undefined,
        attachments: pick(random, ATTACHMENTS as ReadonlyArray<unknown>),
      },
      resendStatus: resendOk ? 200 : 502,
      resendJson: resendOk ? { id: `em-${seed}` } : { message: "fail" },
    };
  });
}
