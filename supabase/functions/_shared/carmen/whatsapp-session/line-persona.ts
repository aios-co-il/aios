import type { CarmenConnectionRole } from "../../carmen-connection-role.ts";
import type { PersonaSource } from "../persona-runtime.ts";

/**
 * Whose character a line speaks as: a personal (secondary) line its owner's
 * pick, the organization's main line the organization's choice (AIO-654), and
 * an ownerless personal line or a line Carmen does not answer on nobody's.
 * Where the line wakes stays with the existing settings; this only names it.
 */
export function linePersonaSource(
  role: CarmenConnectionRole | undefined,
  ownerId: string | null,
): PersonaSource | null {
  if (role === "secondary") {
    return ownerId ? { kind: "user", userId: ownerId } : null;
  }
  return role === "none" ? null : { kind: "organization" };
}
