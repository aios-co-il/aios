/**
 * Reads the state of many ad accounts in few requests (Graph batch), and turns
 * each into its problem. The token travels in the body, never in a URL.
 */
import { isRecord } from "../_shared/is-record.ts";
import { type Problem, problemOf } from "./problem.ts";

const GRAPH = "https://graph.facebook.com/v21.0/";
/** Graph takes 50 calls per batch and each account needs 2. */
const ACCOUNTS_PER_BATCH = 25;
const TIMEOUT_MS = 30_000;

/** null: the account runs. */
export type AccountReading = { adAccountId: string; problem: Problem | null };

/**
 * The accounts that were fully read. One that was not is logged and left out,
 * so a failed read neither alerts nor reports a recovery, and a rejected token
 * does not hide the accounts of the others.
 */
export async function readProblems(
  fetchImpl: typeof fetch,
  token: string,
  adAccountIds: Array<string>,
): Promise<Array<AccountReading>> {
  const readings: Array<AccountReading> = [];
  for (let i = 0; i < adAccountIds.length; i += ACCOUNTS_PER_BATCH) {
    const ids = adAccountIds.slice(i, i + ACCOUNTS_PER_BATCH);
    let answers: Array<Answer>;
    try {
      answers = await graphBatch(fetchImpl, token, ids.flatMap(callsFor));
    } catch (error) {
      console.error(
        "[ad-account-watch] batch failed",
        ids.length,
        error instanceof Error ? error.message : error,
      );
      continue;
    }
    ids.forEach((adAccountId, index) => {
      const [account, billingAds] = answers.slice(index * 2, index * 2 + 2);
      const problem = problemOf(account.body, billingAds.body);
      if (problem === undefined) {
        console.error(
          "[ad-account-watch] account read failed",
          adAccountId,
          account.error ?? billingAds.error ?? "unexpected answer",
        );
        return;
      }
      readings.push({ adAccountId, problem });
    });
  }
  return readings;
}

/** The account itself, and whether any ad waits for billing details. */
function callsFor(adAccountId: string) {
  const ads = new URLSearchParams({
    fields: "id",
    effective_status: '["PENDING_BILLING_INFO"]',
    limit: "1",
  });
  return [
    {
      method: "GET",
      relative_url: `${adAccountId}?fields=account_status,disable_reason,spend_cap,amount_spent`,
    },
    { method: "GET", relative_url: `${adAccountId}/ads?${ads}` },
  ];
}

type Answer = { body: Record<string, unknown> | null; error: string | null };

/** One answer per call, in order; throws when the whole batch failed. */
async function graphBatch(
  fetchImpl: typeof fetch,
  token: string,
  calls: Array<{ method: string; relative_url: string }>,
): Promise<Array<Answer>> {
  const response = await fetchImpl(GRAPH, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      access_token: token,
      include_headers: false,
      batch: calls,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body: unknown = await response.json();
  if (!Array.isArray(body) || body.length !== calls.length) {
    throw new Error(
      `Graph batch: ${graphError(body) ?? `HTTP ${response.status}`}`,
    );
  }
  return body.map(toAnswer);
}

/** A batch entry is null when Graph ran out of time for it. */
function toAnswer(entry: unknown): Answer {
  if (!isRecord(entry) || typeof entry.body !== "string") {
    return { body: null, error: "no answer" };
  }
  let body: unknown;
  try {
    body = JSON.parse(entry.body);
  } catch {
    return { body: null, error: "answer is not JSON" };
  }
  const error = graphError(body);
  return isRecord(body) && !error && entry.code === 200
    ? { body, error: null }
    : { body: null, error: error ?? `code ${entry.code}` };
}

function graphError(body: unknown): string | null {
  if (!isRecord(body) || !isRecord(body.error)) {
    return null;
  }
  return typeof body.error.message === "string" ? body.error.message : "error";
}
