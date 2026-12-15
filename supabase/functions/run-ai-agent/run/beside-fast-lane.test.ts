import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { runBesideFastLane } from "./beside-fast-lane.ts";

/** A promise and the function that settles it, so a test decides the order. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

Deno.test("the setup starts before the fast lane hands over", async () => {
  const fast = deferred<Response | null>();
  const order: Array<string> = [];
  const result = runBesideFastLane(fast.promise, async () => {
    order.push("setup");
    return "full brain";
  });
  await Promise.resolve();
  order.push("handed over");
  fast.resolve(null);
  assertEquals(await result, "full brain");
  // On the old code the setup only began after the fast lane's answer.
  assertEquals(order, ["setup", "handed over"]);
});

Deno.test("a fast answer returns without waiting for the setup", async () => {
  const setupDone = deferred<string>();
  const reply = await runBesideFastLane(
    Promise.resolve(new Response("fast")),
    () => setupDone.promise,
  );
  assertEquals(await (reply as Response).text(), "fast");
  setupDone.resolve("unused");
});

Deno.test("a setup failure stands when the fast lane hands over", async () => {
  await assertRejects(
    () =>
      runBesideFastLane(Promise.resolve(null), () =>
        Promise.reject(new Error("tenant data")),
      ),
    Error,
    "tenant data",
  );
});

Deno.test("a turn without a fast lane runs only the setup", async () => {
  assertEquals(await runBesideFastLane(null, async () => undefined), undefined);
});
