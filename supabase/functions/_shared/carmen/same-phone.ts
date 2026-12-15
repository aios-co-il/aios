import { phoneTail9 } from "../carmen-private-routing.ts";

/**
 * True when both values are full phones (nine digits or more) with the same
 * last nine digits. Unlike `phonesMatch`, a short value never matches by
 * suffix, so a stray "4567" in an allowlist or an identity row cannot admit
 * every number ending in it.
 */
export function samePhone(a: unknown, b: unknown): boolean {
  const tailA = phoneTail9(a);
  return tailA.length === 9 && tailA === phoneTail9(b);
}
