import type { ReactNode } from "react";

import { Input } from "@/components/ui/input";

/** A small label above a figure. */
export function RoiField({
  label,
  className = "font-medium",
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="text-muted-foreground text-xs">{label}</div>
      <div className={className}>{children}</div>
    </div>
  );
}

/** An entered figure: its value when read-only, else a number input. */
export function RoiInputField({
  label,
  readOnly,
  shown,
  value,
  onChange,
}: {
  label: string;
  readOnly: boolean;
  shown: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <div className="text-muted-foreground text-xs">{label}</div>
      {readOnly ? (
        <div className="font-medium">{shown}</div>
      ) : (
        <Input
          type="number"
          min="0"
          step="1"
          value={value}
          placeholder="0"
          onChange={(e) => onChange(e.target.value)}
          className="h-8 text-sm"
        />
      )}
    </div>
  );
}
