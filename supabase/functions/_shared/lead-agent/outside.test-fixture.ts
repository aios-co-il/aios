import type { Row } from "../testing/fake-supabase-rows.ts";

/** A fetch for the sender function and the model: records every body, answers both. */
export function outside(
  modelAnswer: unknown = null,
  onModel = () => {},
  sent: Row = { success: true },
) {
  const sends: Array<Row> = [];
  const prompts: Array<{ messages: Array<{ role: string; content: string }> }> =
    [];
  function answer(url: string | URL | Request, init?: RequestInit) {
    const body = JSON.parse(String(init?.body));
    if (String(url).includes("/functions/v1/")) {
      sends.push(body);
      return Promise.resolve(Response.json(sent));
    }
    prompts.push(body);
    onModel();
    const content = JSON.stringify(modelAnswer);
    return Promise.resolve(
      Response.json({ choices: [{ message: { content } }] }),
    );
  }
  return { fetch: answer, sends, prompts };
}
