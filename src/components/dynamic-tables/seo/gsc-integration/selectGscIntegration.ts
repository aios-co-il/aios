import type { GscIntegrationRow, GscResolvedFallback } from "./gscTypes";

/**
 * Org-wide fallback connection shaped like an integration row, so the
 * site-resolution code reads the resolver's site as this client's mapping.
 */
export function buildGscFallback(
  resolvedFallback: GscResolvedFallback | null | undefined,
  clientId: string,
): GscIntegrationRow | null {
  if (!resolvedFallback?.integrationId) {
    return null;
  }
  return {
    id: resolvedFallback.integrationId,
    settings: {
      google_email: resolvedFallback.ownerEmail || null,
      client_sites: resolvedFallback.siteUrl
        ? { [clientId]: resolvedFallback.siteUrl }
        : {},
      available_sites: [],
    },
    _isFallback: true,
  };
}

/** True when the row maps this client to a property it can read. */
function hasUsableMapping(row: GscIntegrationRow, clientId: string): boolean {
  const mapped = row.settings?.client_sites?.[clientId];
  if (!mapped) {
    return false;
  }
  const sites = row.settings?.available_sites || [];
  const site = sites.find(
    (s: { siteUrl: string; permissionLevel?: string }) => s.siteUrl === mapped,
  );
  // Accept if we don't have permission metadata, or if it's not 'siteUnverifiedUser'
  return !site || site.permissionLevel !== "siteUnverifiedUser";
}

/** Inputs for choosing the report's GSC connection. */
export interface SelectGscIntegrationInput {
  integrations: Array<GscIntegrationRow>;
  clientId: string;
  resolvedFallback?: GscResolvedFallback | null;
  brokenIds: Set<string>;
  selectedIntegrationId?: string;
}

/**
 * Picks the GSC connection, in this order:
 *   1. The connection explicitly selected for this report.
 *   2. A personal/shared integration with a usable mapping for this client.
 *   3. The org-wide fallback resolved server-side (if available).
 *   4. The first personal integration, so the user can pick a site manually.
 * Connections whose token broke are skipped.
 */
export function selectGscIntegration({
  integrations,
  clientId,
  resolvedFallback,
  brokenIds,
  selectedIntegrationId,
}: SelectGscIntegrationInput): GscIntegrationRow | null {
  const usable = integrations.filter((i) => !brokenIds.has(i.id));
  if (!usable.length) {
    return buildGscFallback(resolvedFallback, clientId);
  }
  const explicitlySelected = selectedIntegrationId
    ? usable.find((i) => i.id === selectedIntegrationId)
    : null;
  if (explicitlySelected) {
    return explicitlySelected;
  }
  const withGoodMapping = usable.find((i) => hasUsableMapping(i, clientId));
  if (withGoodMapping) {
    return withGoodMapping;
  }
  return buildGscFallback(resolvedFallback, clientId) || usable[0];
}

/** Adds a broken connection id, keeping the same set when it is already in. */
export function addBrokenId(prev: Set<string>, id: string): Set<string> {
  if (prev.has(id)) {
    return prev;
  }
  const next = new Set(prev);
  next.add(id);
  return next;
}
