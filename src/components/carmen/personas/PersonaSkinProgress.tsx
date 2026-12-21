import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useOptionalTenant } from "@/contexts/TenantContext";
import type { CarmenPersona } from "./carmenPersonas";
import {
  PERSONA_SKIN_COUNT,
  requestPersonaSkins,
  skinsArriving,
} from "./personaPictures";
import { personasListPrefix } from "./useCarmenPersonas";

/** How many of a saved character's skins exist, and a way to make them again. */
export function PersonaSkinProgress({ persona }: { persona: CarmenPersona }) {
  const tenantId = useOptionalTenant()?.currentTenantId ?? null;
  const [asking, setAsking] = useState(false);
  const queryClient = useQueryClient();
  const made = Object.keys(persona.skinPaths).length;
  if (!persona.imagePath || !persona.rowId || made >= PERSONA_SKIN_COUNT) {
    return null;
  }
  const rowId = persona.rowId;

  async function remake() {
    if (!tenantId) {
      return;
    }
    setAsking(true);
    try {
      await requestPersonaSkins(tenantId, rowId, persona.skinPaths);
      // A fresh read starts the polling that shows the skins as they land.
      void queryClient.invalidateQueries({
        queryKey: personasListPrefix(tenantId),
      });
      toast.success("הסקינים בדרך, זה לוקח כמה דקות");
    } catch (error) {
      console.error("[PersonaSkinProgress] skins request failed", error);
      toast.error(
        error instanceof Error ? error.message : "יצירת הסקינים נכשלה",
      );
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <span>
        סקינים: {made} מתוך {PERSONA_SKIN_COUNT}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={asking || skinsArriving([persona])}
        onClick={() => void remake()}
      >
        יצירת הסקינים מחדש
      </Button>
    </div>
  );
}
