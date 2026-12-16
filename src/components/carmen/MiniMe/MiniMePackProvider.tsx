import type { ReactNode } from "react";
import { useCarmenMinimePack } from "@/hooks/useCarmenMinimePack";
import { MiniMePackContext } from "./miniMePack";

/** Gives every Mini Me the organization's chosen character pack. */
export function MiniMePackProvider({ children }: { children: ReactNode }) {
  const { packId } = useCarmenMinimePack();
  return (
    <MiniMePackContext.Provider value={packId}>
      {children}
    </MiniMePackContext.Provider>
  );
}
