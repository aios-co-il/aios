import { ReactNode } from "react";
import { TenantSlugLookupError } from "./TenantSlugLookupError";
import { TenantSlugNotFound } from "./TenantSlugNotFound";

interface TenantSlugRouteGateProps {
  tenantSlug: string | null;
  sessionLoading: boolean;
  userId: string | undefined;
  slugLookupLoading: boolean;
  slugLookupError: boolean;
  slugLookupRetrying: boolean;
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
  slugLookupRetrying,
  tenantFromSlug,
  onRetrySlugLookup,
  children,
}: TenantSlugRouteGateProps) {
  const sessionResolved = !sessionLoading;
  const authenticated = sessionResolved && !!userId;

  if (tenantSlug && slugLookupError && authenticated) {
    return (
      <TenantSlugLookupError
        onRetry={onRetrySlugLookup}
        retrying={slugLookupRetrying}
      />
    );
  }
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
