// Network helpers for parliament.characterization.test.ts. The OpenAI key is
// cached per process, so OpenAI always fails here and its calls (and the key
// lookup) stay off the record; timestamps are masked.

/** Seats share the virtual clock, so a seat's timestamps depend on how far
 * the other seats' waits moved it: every timestamp reads as one mark. */
export function stamped(text: string): string {
  return text.replace(/2026-12-12T\d\d:\d\d:\d\d\.\d{3}Z/g, "<time>");
}

/** Answers OpenAI and its key lookup off the record, the rest via `inner`. */
export function withoutOpenAI(inner: typeof fetch): typeof fetch {
  return ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith("https://api.openai.com/")) {
      return Promise.resolve(new Response("down", { status: 500 }));
    }
    if (
      url.includes("integration_type=eq.llm") ||
      url.includes("/org_ai_keys?")
    ) {
      return Promise.resolve(new Response("[]", { status: 200 }));
    }
    return inner(input, init);
  }) as typeof fetch;
}
