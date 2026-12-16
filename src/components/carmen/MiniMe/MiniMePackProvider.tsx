import type { ReactNode } from "react";
import { useOptionalTenant } from "@/contexts/TenantContext";
import { useCarmenMinimePack } from "@/hooks/useCarmenMinimePack";
import { CLASSIC_MINIME_PACK } from "../../../../supabase/functions/_shared/carmen/minime-packs";
import { MiniMePackContext } from "./miniMePack";

/** Gives every Mini Me the organization's chosen character pack. */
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
  const { packId } = useCarmenMinimePack();
  return (
    <MiniMePackContext.Provider value={packId}>
      {children}
    </MiniMePackContext.Provider>
  );
}
