import {
  isInvalidCursorModelError,
  pickCreativeModelFromCatalog,
  resolveCreativeCursorModel,
} from "../../_shared/cursorCreativeModel.ts";
import { getRepoUrl } from "../../_shared/github-repo.ts";
import {
  cursorFetch,
  parseAgentResponse,
  parseCursorError,
} from "../../_shared/cursor/client.ts";

/** Open a new Creative Direct agent, retrying without a model the API rejects. */
export async function createCreativeAgent(
  apiKey: string,
  promptText: string,
  name: string,
) {
  const envName = Deno.env.get("CURSOR_CLOUD_ENV_NAME") || "";
  // Valid id is composer-2.5 + params.fast — not the alias composer-2.5-fast.
  // Do not inherit CURSOR_MODEL_ID from the coding agent.
  const model = await resolveLiveCreativeModel(apiKey);
  const body: Record<string, unknown> = {
    prompt: { text: promptText },
    autoCreatePR: false,
    name: name.slice(0, 100),
    model,
  };
  if (envName) {
    body.env = { type: "cloud", name: envName };
  } else {
    body.repos = [
      {
        url: getRepoUrl(),
        startingRef: Deno.env.get("CURSOR_STARTING_REF") || "main",
      },
    ];
  }

  /** POST the current body; it is resent without `model` when the API rejects the model. */
  function post() {
    return cursorFetch(apiKey, "https://api.cursor.com/v1/agents", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  let resp = await post();
  let raw = await resp.text();
  if (
    !resp.ok &&
    resp.status === 400 &&
    isInvalidCursorModelError(parseCursorError(raw))
  ) {
    delete body.model;
    resp = await post();
    raw = await resp.text();
  }
  if (!resp.ok) {
    const detail = parseCursorError(raw);
    if (
      resp.status === 402 ||
      resp.status === 429 ||
      /credit|spend|on-demand|usage limit|insufficient|billing|quota/i.test(
        detail,
      )
    ) {
      throw new Error(
        `Cursor agent create ${resp.status}: Cloud Agent spend/credits (not Pro+ desktop). Enable on-demand at cursor.com/dashboard/spending. ${detail.slice(0, 160)}`,
      );
    }
    throw new Error(`Cursor agent create ${resp.status}: ${detail}`);
  }
  return parseAgentResponse(raw);
}

/** The creative model id, checked against Cursor's live model catalog. */
async function resolveLiveCreativeModel(apiKey: string) {
  const preferred = resolveCreativeCursorModel(
    Deno.env.get("CURSOR_CREATIVE_MODEL_ID"),
  );
  try {
    const resp = await cursorFetch(apiKey, "https://api.cursor.com/v1/models", {
      method: "GET",
    });
    if (!resp.ok) {
      return preferred;
    }
    const data = (await resp.json()) as {
      items?: Array<{
        id?: string;
        aliases?: Array<string>;
        parameters?: Array<{ id?: string; values?: Array<{ value?: string }> }>;
      }>;
    };
    return pickCreativeModelFromCatalog(data.items, preferred);
  } catch {
    return preferred;
  }
}
