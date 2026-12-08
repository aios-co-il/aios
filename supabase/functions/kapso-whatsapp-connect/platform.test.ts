// kapsoPlatform: reading the customer's phone numbers from the Platform API.
import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { kapsoPlatform } from "./platform.ts";
import { KapsoApiError } from "./platform-response.ts";

/** Runs `body` with fetch answering every request with `answer`. */
async function withAnswer(answer: unknown, body: () => Promise<void>) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = () =>
    Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
  try {
    await body();
  } finally {
    globalThis.fetch = realFetch;
  }
}

Deno.test(
  "a filtered number without customer_id is the customer's; another customer's stays theirs",
  async () => {
    const data = [
      { phone_number_id: "1" },
      { phone_number_id: "2", customer_id: null },
      { phone_number_id: "3", customer_id: "cust-2" },
    ];
    await withAnswer({ data }, async () => {
      const numbers = await kapsoPlatform("key").customerPhoneNumbers("cust-1");

      assertEquals(
        numbers.map((number) => number.customer_id),
        ["cust-1", "cust-1", "cust-2"],
      );
    });
  },
);

Deno.test(
  "a 2xx answer without a list throws instead of reading as empty",
  async () => {
    await withAnswer({ data: {} }, async () => {
      await assertRejects(
        () => kapsoPlatform("key").customerPhoneNumbers("cust-1"),
        KapsoApiError,
        "kapso_response_without_list",
      );
    });
  },
);

Deno.test(
  "a malformed customer lookup throws instead of creating a customer",
  async () => {
    for (const answer of ["not json", JSON.stringify({ data: {} })]) {
      const methods: Array<string> = [];
      const realFetch = globalThis.fetch;
      globalThis.fetch = (_input, init) => {
        methods.push(init?.method ?? "GET");
        return Promise.resolve(new Response(answer, { status: 200 }));
      };
      try {
        await assertRejects(() =>
          kapsoPlatform("key").findOrCreateCustomer("tenant-1", "Acme"),
        );
      } finally {
        globalThis.fetch = realFetch;
      }
      assertEquals(methods, ["GET"]);
    }
  },
);

Deno.test("an empty customer lookup creates the customer", async () => {
  const calls: Array<string> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (_input, init) => {
    const method = init?.method ?? "GET";
    calls.push(method);
    const answer =
      method === "POST"
        ? { data: { id: "cust-9", name: "Acme" } }
        : { data: [] };
    return Promise.resolve(
      new Response(JSON.stringify(answer), { status: 200 }),
    );
  };
  try {
    const customer = await kapsoPlatform("key").findOrCreateCustomer(
      "tenant-1",
      "Acme",
    );

    assertEquals(customer, { id: "cust-9", name: "Acme" });
  } finally {
    globalThis.fetch = realFetch;
  }
  assertEquals(calls, ["GET", "POST"]);
});

/** Runs `body` with fetch answering the webhook list with `listed`; returns the methods sent. */
async function webhookCalls(
  listed: Array<unknown>,
  body: (id: string) => void,
): Promise<Array<string>> {
  const methods: Array<string> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (_input, init) => {
    const method = init?.method ?? "GET";
    methods.push(method);
    const answer =
      method === "POST" ? { data: { id: "wh-new" } } : { data: listed };
    return Promise.resolve(
      new Response(JSON.stringify(answer), { status: 200 }),
    );
  };
  try {
    body(
      await kapsoPlatform("key").createMetaWebhook(
        "555",
        "https://f/hook",
        "s",
      ),
    );
  } finally {
    globalThis.fetch = realFetch;
  }
  return methods;
}

Deno.test("an existing Meta webhook of the number is reused", async () => {
  const methods = await webhookCalls([{ id: "wh-old" }], (id) =>
    assertEquals(id, "wh-old"),
  );

  assertEquals(methods, ["GET"]);
});

Deno.test("a number without a Meta webhook gets one", async () => {
  const methods = await webhookCalls([], (id) => assertEquals(id, "wh-new"));

  assertEquals(methods, ["GET", "POST"]);
});
