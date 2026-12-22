import { assertStrictEquals } from "jsr:@std/assert@1";
import { runsAsCarmen } from "./peer-caller.ts";

Deno.test(
  "only Lilo's caller runs as Carmen, and the switch turns it off",
  () => {
    assertStrictEquals(
      runsAsCarmen("claude", () => undefined),
      true,
    );
    assertStrictEquals(
      runsAsCarmen("cursor", () => undefined),
      false,
    );
    assertStrictEquals(
      runsAsCarmen("agent", () => undefined),
      false,
    );
    assertStrictEquals(
      runsAsCarmen("claude", () => " OFF "),
      false,
    );
  },
);
