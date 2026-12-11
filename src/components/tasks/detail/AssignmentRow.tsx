import type { ReactNode } from "react";

/** One labelled row of the assignment section. */
export function AssignmentRow({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2 py-1.5 border-t">
      <div className="w-[4.25rem] shrink-0 flex items-center gap-1 text-[11px] text-muted-foreground">
        {icon}
        {label}
      </div>
      {children}
    </div>
  );
}
