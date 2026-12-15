import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  ADS_ENTITY_LEVEL_LABELS,
  type AdsEntityLevel,
} from "@/lib/adsEntityLevel";
import { cn } from "@/lib/utils";

type Props = {
  level: AdsEntityLevel;
  /** Where the rows are missing, said after the level (e.g. "בקישור זה"). */
  where?: string;
  /** What the viewer can do about it, after the sentence. */
  hint?: ReactNode;
  className?: string;
  /** Replaces the sentence, e.g. while the level's rows load. */
  children?: ReactNode;
};

/** The dashed card a report shows under the level tabs when a level has no rows. */
export function AdsLevelEmptyState({
  level,
  where,
  hint,
  className,
  children,
}: Props) {
  const label = ADS_ENTITY_LEVEL_LABELS[level];
  return (
    <Card className={cn("border-dashed", className)}>
      <CardContent
        className="py-8 text-center text-sm text-muted-foreground"
        dir="rtl"
      >
        {children ?? (
          <>
            {`אין עדיין נתונים ברמת ${label}${where ? ` ${where}` : ""}.`}
            {hint && <> {hint}</>}
          </>
        )}
      </CardContent>
    </Card>
  );
}
