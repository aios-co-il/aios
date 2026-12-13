import { assertStrictEquals } from "jsr:@std/assert@1";
import { runsAsCarmen } from "./peer-caller.ts";

Deno.test(
  "only Lilo's caller runs as Carmen, and only when the switch is on",
  () => {
    assertStrictEquals(
      runsAsCarmen("claude", () => " ON "),
      true,
    );
    assertStrictEquals(
      runsAsCarmen("cursor", () => "on"),
      false,
    );
    assertStrictEquals(
      runsAsCarmen("agent", () => "on"),
      false,
    );
    assertStrictEquals(
      runsAsCarmen("claude", () => undefined),
      false,
    );
    assertStrictEquals(
      runsAsCarmen("claude", () => "off"),
      false,
    );
  },
);
