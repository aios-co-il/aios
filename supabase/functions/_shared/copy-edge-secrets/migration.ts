// Rules for copying every Edge Function secret to a project that replaces this one
// (a region move). The values come from Deno.env on the source; names come from the
// Management API, which never returns values.

/** Supabase sets these itself on every project; copying them would point the target at the source. */
export function isPlatformManagedSecret(name: string): boolean {
  return name.toUpperCase().startsWith("SUPABASE_");
}

/** Every secret name the source defines, minus platform-managed ones, deduplicated and sorted. */
export function selectMigrationSecrets(
  names: ReadonlyArray<string>,
): Array<string> {
  const trimmed = names.map((n) => String(n).trim()).filter(Boolean);
  return [...new Set(trimmed)]
    .filter((n) => !isPlatformManagedSecret(n))
    .sort();
}

/** The target must be another project in the source's organization. */
export function assertMigrationTarget(
  source: { ref: string; organizationId: string },
  target: { ref: string; organizationId: string },
): void {
  if (!source.ref || !source.organizationId) {
    throw new Error("missing source project");
  }
  if (target.ref === source.ref) {
    throw new Error("refusing to copy onto the source project");
  }
  if (target.organizationId !== source.organizationId) {
    throw new Error("target project is in another organization");
  }
}

/**
 * Target refs Production may copy into, from SECRET_COPY_TARGET_REFS (comma-separated).
 * Unset or empty means no target is allowed, so the copier stays off by default.
 */
export function allowedTargetRefs(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((ref) => ref.trim())
      .filter(Boolean),
  );
}

/** Refuses any target the Production owner has not named in SECRET_COPY_TARGET_REFS. */
export function assertAllowedTarget(
  targetRef: string,
  allowed: Set<string>,
): void {
  if (!allowed.has(targetRef)) {
    throw new Error("target project is not allowed");
  }
}
