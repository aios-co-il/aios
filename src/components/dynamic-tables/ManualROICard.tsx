import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";

import { Card } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

import { RoiField, RoiInputField } from "./manual-roi/RoiField";
import { inputText, roiFigures, signColor } from "./manual-roi/roiFigures";
import {
  type ManualRoi,
  useManualRoiSave,
} from "./manual-roi/useManualRoiSave";

interface ManualROICardProps {
  tableId: string;
  spend: number;
  leads: number;
  currency: string;
  initialClosures?: number | null;
  initialRevenue?: number | null;
  readOnly?: boolean;
  /** Not read: saves are merge-only patches. Kept for existing callers. */
  integrationSettings?: Record<string, unknown> | null;
  /**
   * Optional custom save function. When provided (e.g. shared-link viewers
   * who don't have a Supabase session), it's called instead of the default
   * direct Supabase update.
   */
  saveFn?: (manual_roi: ManualRoi) => Promise<void>;
}

/** Closures and revenue a client enters for an ad table, with profit and ROI. */
export function ManualROICard({
  tableId,
  spend,
  leads,
  currency,
  initialClosures,
  initialRevenue,
  readOnly = false,
  saveFn,
}: ManualROICardProps) {
  const [closures, setClosures] = useState(inputText(initialClosures));
  const [revenue, setRevenue] = useState(inputText(initialRevenue));
  const [open, setOpen] = useState(false);
  const { saving, scheduleSave } = useManualRoiSave({
    tableId,
    readOnly,
    saveFn,
  });

  // Sync if initial values change (e.g., table refetch)
  useEffect(() => {
    setClosures(inputText(initialClosures));
    setRevenue(inputText(initialRevenue));
  }, [initialClosures, initialRevenue]);

  const figures = roiFigures({ spend, leads, closures, revenue });
  /** An amount in the table's currency, whole units. */
  function formatCurrency(n: number) {
    return `${currency}${n.toLocaleString("he-IL", { maximumFractionDigits: 0 })}`;
  }

  return (
    <Card className="mb-4 p-4" dir="rtl">
      <Collapsible open={open} onOpenChange={setOpen}>
        <div className="flex items-center justify-between">
          <CollapsibleTrigger className="flex items-center gap-2 group">
            <ChevronDown
              className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
            />
            <h3 className="font-semibold text-base">סיכום ROI ידני</h3>
          </CollapsibleTrigger>
          {saving && (
            <span className="text-xs text-muted-foreground">שומר...</span>
          )}
        </div>

        <CollapsibleContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 mb-4 text-sm">
            <RoiField label="הוצאה">{formatCurrency(spend)}</RoiField>
            <RoiField label="לידים">{leads.toLocaleString("he-IL")}</RoiField>
            <RoiInputField
              label="סגירות"
              readOnly={readOnly}
              shown={
                figures.hasData ? figures.closures.toLocaleString("he-IL") : "—"
              }
              value={closures}
              onChange={(value) => {
                setClosures(value);
                scheduleSave(value, revenue);
              }}
            />
            <RoiInputField
              label="הכנסות"
              readOnly={readOnly}
              shown={figures.hasData ? formatCurrency(figures.revenue) : "—"}
              value={revenue}
              onChange={(value) => {
                setRevenue(value);
                scheduleSave(closures, value);
              }}
            />
          </div>

          {figures.hasData ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t text-sm">
              <RoiField label="אחוז סגירה">
                {figures.closingRate.toLocaleString("he-IL", {
                  maximumFractionDigits: 1,
                })}
                %
              </RoiField>
              <RoiField label="עלות לסגירה">
                {figures.closures > 0
                  ? formatCurrency(figures.costPerClosure)
                  : "—"}
              </RoiField>
              <RoiField
                label="רווח"
                className={`font-semibold ${signColor(figures.profit)}`}
              >
                {formatCurrency(figures.profit)}
              </RoiField>
              <RoiField
                label="ROI"
                className={`font-semibold ${signColor(figures.roi)}`}
              >
                {figures.roi.toLocaleString("he-IL", {
                  maximumFractionDigits: 1,
                })}
                %
              </RoiField>
            </div>
          ) : (
            !readOnly && (
              <div className="pt-3 border-t text-xs text-muted-foreground">
                הזן סגירות והכנסות כדי לראות חישוב רווח ו-ROI.
              </div>
            )
          )}
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
