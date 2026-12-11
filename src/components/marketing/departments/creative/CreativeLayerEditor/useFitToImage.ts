import { useState } from "react";
import { toast } from "sonner";

import { proposeAndApplySlots } from "../textSlots";
import { loadImagePixels } from "../textSlotsImage";
import type { CreativeVariation } from "../types";

/** Move the text slots into the quietest area of the image, falling back to the template's slots. */
export function useFitToImage(
  variation: CreativeVariation,
  onChange: (next: CreativeVariation) => void,
) {
  const [fitting, setFitting] = useState(false);

  async function fitToImage() {
    setFitting(true);
    try {
      const buffer = await loadImagePixels(variation.imageUrl);
      const next = proposeAndApplySlots(variation, buffer);
      onChange(next.variation);
      toast.success(
        next.slots[0]?.source === "pixels"
          ? "הטקסט הוזז לכיס השקט בתמונה"
          : "לא נמצא כיס ברור — חזרנו לסלוטים של הטמפלייט",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "ההתאמה לתמונה נכשלה",
      );
    } finally {
      setFitting(false);
    }
  }

  return { fitting, fitToImage };
}
