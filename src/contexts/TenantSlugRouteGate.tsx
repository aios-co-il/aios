import { ReactNode } from "react";
import { TenantSlugLookupError } from "./TenantSlugLookupError";
import { TenantSlugNotFound } from "./TenantSlugNotFound";

interface TenantSlugRouteGateProps {
  tenantSlug: string | null;
  sessionLoading: boolean;
  userId: string | undefined;
  slugLookupLoading: boolean;
  slugLookupError: boolean;
  tenantFromSlug: { id: string } | null | undefined;
  onRetrySlugLookup: () => void;
  children: ReactNode;
}

/** Blocks only authenticated users without access; signed-out visitors reach auth redirect. */
export function TenantSlugRouteGate({
  tenantSlug,
  sessionLoading,
  userId,
  slugLookupLoading,
  slugLookupError,
  tenantFromSlug,
  onRetrySlugLookup,
  children,
}: TenantSlugRouteGateProps) {
  if (tenantSlug && slugLookupError) {
    return <TenantSlugLookupError onRetry={onRetrySlugLookup} />;
  }

  const sessionResolved = !sessionLoading;
  const authenticated = sessionResolved && !!userId;
  const unknownSlug =
    !!tenantSlug &&
    sessionResolved &&
    authenticated &&
    !slugLookupLoading &&
    !tenantFromSlug;

  if (unknownSlug) {
    return <TenantSlugNotFound slug={tenantSlug} />;
  }

  return <>{children}</>;
}
