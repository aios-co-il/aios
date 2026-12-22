// Seeded worlds for the submit-signature characterization test: the signer's
// request, the signing RPCs' answers and the signed-PDF function's answer.
import { pick, rng } from "../_shared/testing/seeded.ts";
import {
  type Call,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const TOKEN = "0f8fad5b-d9cb-469f-a165-70867728950e";

function requestHeaders(rnd: () => number): Headers {
  const headers = new Headers({ "Content-Type": "application/json" });
  const ip = pick(rnd, ["forwarded", "cf", "real", "none"]);
  if (ip === "forwarded") {
    headers.set(
      "x-forwarded-for",
      pick(rnd, [" 1.2.3.4 , 5.6.7.8", "9.9.9.9"]),
    );
  } else if (ip === "cf") {
    headers.set("cf-connecting-ip", "2.2.2.2");
  } else if (ip === "real") {
    headers.set("x-real-ip", "3.3.3.3");
  }
  return headers;
}

function body(rnd: () => number): string {
  if (rnd() < 0.04) {
    return "not json";
  }
  return JSON.stringify({
    token:
      rnd() < 0.85
        ? pick(rnd, [TOKEN, TOKEN.toUpperCase()])
        : pick(rnd, ["abc", 5]),
    signatureData:
      rnd() < 0.8 ? "data:image/png;base64,AAA" : pick(rnd, ["", undefined]),
    fieldValues: pick(rnd, [undefined, { f1: "Dana" }]),
    action: pick(rnd, [
      undefined,
      "sign",
      "sign",
      "decline",
      "decline",
      "approve",
    ]),
  });
}

function rpcAnswer(rnd: () => number): unknown {
  return pick(rnd, [
    { document_id: "doc-1", document_status: "completed", signed: true },
    { document_id: "doc-1", document_status: "completed", signed: true },
    { document_id: "doc-1", document_status: "partially_signed" },
    { document_status: "completed" },
    new Status(400, { message: "token_expired", code: "P0001" }),
    new Status(500, { message: "db down" }),
  ]);
}

/** The seeded request, network and runtime for one run. */
export function world(seed: number) {
  const rnd = rng(seed * 7919 + 11);
  const method = seed % 23 === 0 ? "OPTIONS" : "POST";
  const request = new Request("https://fn.test/submit-signature", {
    method,
    headers: requestHeaders(rnd),
    body: method === "POST" ? body(rnd) : undefined,
  });
  const submit = rpcAnswer(rnd);
  const decline = rpcAnswer(rnd);
  const pdf = pick<unknown>(rnd, [
    { ok: true },
    { error: "render failed" },
    new Status(502, { error: "bad gateway" }),
    new Status(500, "not json"),
  ]);
  const background = rnd() < 0.4;
  const routes: Array<Route> = [
    rest("POST", "rpc/submit_signature_by_token", submit),
    rest("POST", "rpc/decline_signature_by_token", decline),
    (call: Call) =>
      call.url.includes("/functions/v1/generate-signed-pdf") ? pdf : undefined,
  ];
  return { request, routes, background };
}
