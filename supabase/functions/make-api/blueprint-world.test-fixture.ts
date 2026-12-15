// Seeded Make.com blueprints for the clone and patch actions: Google Ads and
// HTTP modules with and without mappers, segments, attributes, headers and
// body data, wrapped the ways the blueprint endpoint answers.
import { pick } from "../_shared/testing/seeded.ts";

type Rnd = () => number;

const MODULES = [
  "google-ads:getReport",
  "google-ads-reports:search",
  "adwords:legacy",
  "googleads:list",
  "http:ActionMakeRequest",
  "http:ActionSendData",
  "json:ParseJSON",
  "",
];

/** A blueprint response: bare, wrapped, wrapped twice or as a JSON string. */
export function blueprint(rnd: Rnd): unknown {
  const bare: Record<string, unknown> = {
    name: "Template",
    code: "OK",
    flow: rnd() < 0.1 ? "not-a-list" : flow(rnd),
    metadata: { zone: "eu1" },
  };
  if (rnd() < 0.08) {
    delete bare.flow;
  }
  const shape = rnd();
  if (shape < 0.35) {
    return { code: "OK", response: { blueprint: bare } };
  }
  if (shape < 0.6) {
    return { blueprint: bare };
  }
  if (shape < 0.8) {
    return bare;
  }
  return JSON.stringify({ response: { blueprint: bare } });
}

function flow(rnd: Rnd): Array<Record<string, unknown>> {
  const count = Math.floor(rnd() * 5);
  return Array.from({ length: count }, (_, i) => module(rnd, i));
}

function module(rnd: Rnd, i: number): Record<string, unknown> {
  const result: Record<string, unknown> = { module: pick(rnd, MODULES) };
  if (rnd() < 0.8) {
    result.id = i + 2;
  }
  if (rnd() < 0.5) {
    result.metadata = { designer: { x: i } };
  }
  if (rnd() < 0.5) {
    result.parameters = { __IMTCONN__: 1 };
  }
  if (rnd() < 0.85) {
    result.mapper = mapper(rnd);
  }
  return result;
}

function mapper(rnd: Rnd): Record<string, unknown> {
  const result: Record<string, unknown> = { url: "https://old.test" };
  result.segments = pick(rnd, [
    undefined,
    "segments.date",
    ["segments.device"],
    ["segments.date"],
  ]);
  result.attributes = pick(rnd, [undefined, ["campaign.status"], "x"]);
  result.data = pick(rnd, [
    undefined,
    '{"table_id":"old","campaign_type":"ecommerce"}',
    { table_id: "old" },
    '"table_id": "old", broken',
    "",
  ]);
  result.headers = pick(rnd, [
    undefined,
    [],
    [{ name: "x-webhook-secret", value: "old" }],
    [{ name: "Content-Type", value: "application/json" }],
  ]);
  return result;
}
