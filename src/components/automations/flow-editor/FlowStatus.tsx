import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/** Full-height spinner while the tenant or the flow loads. */
export function FlowSpinner({ heightClass, className }: FlowBoxProps) {
  return (
    <div
      className={cn("flex items-center justify-center", heightClass, className)}
    >
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
    </div>
  );
}

interface FlowBoxProps {
  heightClass: string;
  className?: string;
}

interface FlowNoticeProps extends FlowBoxProps {
  backLabel: string;
  onBack: () => void;
  children: ReactNode;
}

/** Full-height message with a way back, for load errors and missing flows. */
export function FlowNotice({
  heightClass,
  className,
  backLabel,
  onBack,
  children,
}: FlowNoticeProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 p-8 text-center",
        heightClass,
        className,
      )}
      dir="rtl"
    >
      {children}
      <Button variant="outline" onClick={onBack}>
        {backLabel}
      </Button>
    </div>
  );
}

/** Banner over a flow shared from another tenant, which is view-only here. */
export function MirrorBanner() {
  return (
    <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/30 text-xs text-amber-700 dark:text-amber-400 text-center">
      אוטומציה זו שותפה אליך מארגון אחר ומוצגת כצפייה בלבד. היא רצה פעם אחת בלבד
      מהארגון שבעליה.
    </div>
  );
}
