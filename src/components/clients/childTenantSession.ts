const STORAGE_PREFIX = "client-child-tenant:";

export type StoredClientChildTenant = { id: string; slug: string };

export function rememberClientChildTenant(
  clientId: string,
  tenant: { id: string; slug: string },
) {
  try {
    sessionStorage.setItem(
      `${STORAGE_PREFIX}${clientId}`,
      JSON.stringify({ id: tenant.id, slug: tenant.slug }),
    );
  } catch {
    // ignore quota / private mode
  }
}

export function readStoredClientChildTenant(
  clientId: string,
): StoredClientChildTenant | null {
  try {
    const raw = sessionStorage.getItem(`${STORAGE_PREFIX}${clientId}`);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as StoredClientChildTenant;
    if (parsed?.id && parsed?.slug) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
