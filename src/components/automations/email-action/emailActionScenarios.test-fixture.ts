/**
 * Seeded scenarios for the email step form: the sender domains, starting
 * configuration and fields, and the edits, picks and variable clicks to play.
 */
export type Step =
  | { kind: "pick"; index: number }
  | { kind: "mode"; custom: boolean }
  | { kind: "type"; field: number; text: string }
  | { kind: "cursor"; body: boolean; at: number }
  | { kind: "variable"; index: number; body: boolean }
  | { kind: "recipients" }
  | { kind: "fields" };

export interface Scenario {
  loading: boolean;
  domains: Array<object> | undefined;
  config: Record<string, unknown> | null;
  fields: Array<{ key: string; label: string }>;
  steps: Array<Step>;
}

const DOMAINS = [
  {
    id: "d1",
    domain: "aios.co.il",
    default_local: "noreply",
    from_name: "AIOS",
    is_default: false,
  },
  {
    id: "d2",
    domain: "client.com",
    default_local: "hello",
    from_name: null,
    is_default: true,
  },
  {
    id: "d3",
    domain: "x.io",
    default_local: "",
    from_name: "X",
    is_default: false,
  },
];
const FIELDS = [
  { key: "contact_name", label: "שם" },
  { key: "phone", label: "טלפון" },
  { key: "fb_campaign", label: "קמפיין" },
  { key: "fb_form", label: "טופס" },
];
const CONFIGS = [
  null,
  {},
  {
    from_mode: "custom",
    from_local: "pd",
    from_name: "PD",
    reply_to: "r@x.co",
  },
  {
    sender_domain_id: "d3",
    subject_template: "Hi {{x}}",
    body_template: "Body",
  },
  { sender_domain_id: "gone", recipient_email: "old@x.co", send_to_lead: true },
];
const TEXTS = ["", "abc", "שלום", "a@b.co"];

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 22695477 + 1) >>> 0;
    return s / 2 ** 32;
  };
}

function pick<T>(r: () => number, items: ReadonlyArray<T>): T {
  return items[Math.floor(r() * items.length)];
}

function step(r: () => number): Step {
  const roll = r();
  if (roll < 0.12) {
    return { kind: "pick", index: Math.floor(r() * 3) };
  }
  if (roll < 0.24) {
    return { kind: "mode", custom: r() < 0.6 };
  }
  if (roll < 0.5) {
    return { kind: "type", field: Math.floor(r() * 6), text: pick(r, TEXTS) };
  }
  if (roll < 0.62) {
    return { kind: "cursor", body: r() < 0.5, at: Math.floor(r() * 5) };
  }
  if (roll < 0.88) {
    return { kind: "variable", index: Math.floor(r() * 5), body: r() < 0.5 };
  }
  return { kind: r() < 0.5 ? "recipients" : "fields" };
}

/** Build scenario `seed`; the same seed always gives the same scenario. */
export function scenario(seed: number): Scenario {
  const r = rng(seed + 3);
  const domains =
    r() < 0.1 ? undefined : r() < 0.15 ? [] : DOMAINS.filter(() => r() < 0.7);
  return {
    loading: r() < 0.08,
    domains,
    config: pick(r, CONFIGS),
    fields: FIELDS.filter(() => r() < 0.6),
    steps: Array.from({ length: 3 + Math.floor(r() * 8) }, () => step(r)),
  };
}
