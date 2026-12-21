import type { ReactNode } from "react";
import { useOptionalTenant } from "@/contexts/TenantContext";
import { useCarmenMinimePack } from "@/hooks/useCarmenMinimePack";
import { CLASSIC_MINIME_PACK } from "../../../../supabase/functions/_shared/carmen/minime-packs";
import { MiniMePackContext, OrgMiniMePackContext } from "./miniMePack";

/** Gives every Mini Me the pack of the user's character, else the organization's. */
export function MiniMePackProvider({ children }: { children: ReactNode }) {
  const tenantContext = useOptionalTenant();
  if (!tenantContext?.currentTenantId) {
    return (
      <MiniMePackContext.Provider value={CLASSIC_MINIME_PACK}>
        {children}
      </MiniMePackContext.Provider>
    );
  }
  return <MiniMePackProviderLoaded>{children}</MiniMePackProviderLoaded>;
}

function MiniMePackProviderLoaded({ children }: { children: ReactNode }) {
  const { packId, orgPackId } = useCarmenMinimePack();
  return (
    <OrgMiniMePackContext.Provider value={orgPackId}>
      <MiniMePackContext.Provider value={packId}>
        {children}
      </MiniMePackContext.Provider>
    </OrgMiniMePackContext.Provider>
  );
}
