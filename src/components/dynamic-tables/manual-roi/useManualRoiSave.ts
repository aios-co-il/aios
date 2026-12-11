import { useRef, useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";

import { manualRoiPayload } from "./roiFigures";

/** A manual_roi value as it is stored on the table. */
export type ManualRoi = { closures: number | null; revenue: number | null };

/** Waits this long after the last keystroke before saving. */
const SAVE_DELAY_MS = 600;

/**
 * Debounced saving of the entered closures and revenue: through `saveFn`
 * when given (shared-link viewers without a session), else a merge-only
 * crm-tables PATCH. Read-only cards never save.
 */
export function useManualRoiSave(options: {
  tableId: string;
  readOnly: boolean;
  saveFn?: (manualRoi: ManualRoi) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const debounceRef = useRef<number | null>(null);

  /** Saves now; a failure shows a toast. */
  async function save(closures: string, revenue: string) {
    if (options.readOnly) {
      return;
    }
    setSaving(true);
    try {
      await persist(manualRoiPayload(closures, revenue));
    } catch (e) {
      toast.error(
        "שגיאה בשמירת נתוני ROI: " +
          ((e as { message?: string })?.message || ""),
      );
    } finally {
      setSaving(false);
    }
  }

  /** Writes the value through saveFn or the crm-tables function. */
  async function persist(payload: ManualRoi) {
    if (options.saveFn) {
      await options.saveFn(payload);
      return;
    }
    if (!options.tableId) {
      return;
    }
    // Merge-only patch so currency / sync metadata are not wiped by a stale settings blob.
    const { error } = await supabase.functions.invoke("crm-tables", {
      method: "PATCH",
      body: {
        table_id: options.tableId,
        integration_settings: { manual_roi: payload },
      },
    });
    if (error) {
      throw error;
    }
  }

  /** Saves after typing pauses, replacing any pending save. */
  function scheduleSave(closures: string, revenue: string) {
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(
      () => save(closures, revenue),
      SAVE_DELAY_MS,
    );
  }

  return { saving, scheduleSave };
}
