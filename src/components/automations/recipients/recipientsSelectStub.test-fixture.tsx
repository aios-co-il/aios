/**
 * Plain stand-in for the Radix select: every item is always rendered as a
 * button that picks its value, so a test can read and pick options directly.
 */
import { createContext, useContext, type ReactNode } from "react";
import { vi } from "vitest";

const Pick = createContext<(value: string) => void>(() => {});

interface SelectProps {
  value?: string;
  onValueChange?: (value: string) => void;
  children: ReactNode;
}

export function Select({ value, onValueChange, children }: SelectProps) {
  return (
    <Pick.Provider value={onValueChange ?? (() => {})}>
      <div data-select={value ?? ""}>{children}</div>
    </Pick.Provider>
  );
}

export function SelectItem({
  value,
  children,
  className,
}: {
  value: string;
  children: ReactNode;
  className?: string;
}) {
  const pick = useContext(Pick);
  return (
    <button
      type="button"
      data-item={value}
      className={className}
      onClick={() => pick(value)}
    >
      {children}
    </button>
  );
}

export function Part({
  children,
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}

export function SelectValue({ placeholder }: { placeholder?: string }) {
  return <span data-placeholder={placeholder ?? ""} />;
}

vi.mock("@/components/ui/select", () => ({
  Select,
  SelectItem,
  SelectValue,
  SelectContent: Part,
  SelectTrigger: Part,
  SelectGroup: Part,
  SelectLabel: Part,
  SelectSeparator: () => <hr />,
}));
