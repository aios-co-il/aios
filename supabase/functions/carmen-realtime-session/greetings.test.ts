import { assert, assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { DEFAULT_ASSISTANT_NAME } from "../_shared/carmen/assistant-name.ts";
import { BUILTIN_PERSONAS } from "../_shared/carmen/personas.ts";
import { connectedGreetings, pickGreeting } from "./greetings.ts";

const MINI_ME = { persona: BUILTIN_PERSONAS.minime, gender: "male" } as const;

describe("pickGreeting", () => {
  it("spreads over every greeting", () => {
    const lines = connectedGreetings(MINI_ME);

    const picked = lines.map((_, i) =>
      pickGreeting(MINI_ME, () => i / lines.length),
    );

    assertEquals(picked, lines);
  });

  it("stays in range at the top edge", () => {
    const lines = connectedGreetings(null);

    assertEquals(
      pickGreeting(null, () => 0.999999),
      lines[lines.length - 1],
    );
  });

  it("uses the default assistant name when no character is given", () => {
    assertEquals(
      pickGreeting(undefined, () => 0.999999),
      `${DEFAULT_ASSISTANT_NAME} כאן. מה צריך?`,
    );
    assertEquals(
      pickGreeting(null, () => 0.999999, "לילו"),
      "לילו כאן. מה צריך?",
    );
  });
});

describe("connectedGreetings", () => {
  it("speaks in the masculine for a male character and names it", () => {
    const lines = connectedGreetings(MINI_ME);

    assert(lines.includes("כן, אני שומע."));
    assert(!lines.includes("כן, אני שומעת."));
    assert(lines.includes("מיני מי כאן. מה צריך?"));
  });

  it("keeps the default assistant feminine and names it", () => {
    const lines = connectedGreetings(null, "לילו");

    assert(lines.includes("כן, אני שומעת."));
    assert(!lines.includes("כן, אני שומע."));
    assert(lines.includes("לילו כאן. מה צריך?"));
  });

  it("names a female character in the feminine", () => {
    const lines = connectedGreetings({ ...MINI_ME, gender: "female" });

    assert(lines.includes("כן, אני שומעת."));
    assert(lines.includes("מיני מי כאן. מה צריך?"));
  });

  it("no greeting falls back to the old generic line", () => {
    for (const greeter of [null, MINI_ME]) {
      assert(connectedGreetings(greeter).every((g) => !g.includes("מקשיבה")));
    }
  });
});
