export function getSlugFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/t\/([^/]+)/);
  return match ? match[1] : null;
}

function safeGetLocalStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetLocalStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage failures in restricted browsers
  }
}

// Cache slug → tenantId in localStorage so we can skip the DB-sync spinner
// on repeat visits to the same tenant.
export function getCachedSlugId(slug: string): string | null {
  return safeGetLocalStorage(`tenantSlugId_${slug}`);
}

export function setCachedSlugId(slug: string, id: string) {
  safeSetLocalStorage(`tenantSlugId_${slug}`, id);
}

export function getSelectedTenantId(): string | null {
  return safeGetLocalStorage("selectedTenantId");
}

export function setSelectedTenantId(tenantId: string) {
  safeSetLocalStorage("selectedTenantId", tenantId);
}
