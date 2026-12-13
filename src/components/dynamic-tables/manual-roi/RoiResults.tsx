import { RoiField } from "./RoiField";
import { type roiFigures, signColor } from "./roiFigures";

/**
 * Closing rate, cost per closure, profit and ROI once anything is entered;
 * before that, a hint for an editable card.
 */
export function RoiResults({
  figures,
  readOnly,
  formatCurrency,
}: {
  figures: ReturnType<typeof roiFigures>;
  readOnly: boolean;
  formatCurrency: (n: number) => string;
}) {
  return figures.hasData ? (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t text-sm">
      <RoiField label="אחוז סגירה">
        {figures.closingRate.toLocaleString("he-IL", {
          maximumFractionDigits: 1,
        })}
        %
      </RoiField>
      <RoiField label="עלות לסגירה">
        {figures.closures > 0 ? formatCurrency(figures.costPerClosure) : "—"}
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
  );
}
