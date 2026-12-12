import { Crosshair } from "lucide-react";
import { type SignatureFieldType, getFieldLabel } from "../signatureFieldTypes";
import { SignaturePageNavigation } from "../SignaturePageNavigation";

/** The bar above the page: what a click will do, and the page navigation. */
export function PlacerStatusBar(props: {
  placingType: SignatureFieldType | null;
  currentPage: number;
  numPages: number;
  onPageChange: (page: number) => void;
}) {
  const { placingType, currentPage } = props;
  return (
    <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg border bg-muted/40 shrink-0">
      {placingType !== null ? (
        <span className="text-sm text-primary font-medium flex items-center gap-1">
          <Crosshair className="h-4 w-4" />
          מצב הצבה: {getFieldLabel(placingType)} בעמוד {currentPage} — לחץ על
          מקום ריק להוספה
        </span>
      ) : (
        <span className="text-sm text-muted-foreground">
          בחר שדה מימין והצב על העמוד הפעיל, או גרור שדה קיים
        </span>
      )}
      <SignaturePageNavigation
        page={currentPage}
        count={props.numPages}
        onChange={props.onPageChange}
      />
    </div>
  );
}
