/**
 * Plain stand-in for the Radix select in the mailing action tests: every item
 * is rendered as a button (keeping `disabled`) that picks its value.
 */
import { createContext, useContext, type ReactNode } from "react";
import { vi } from "vitest";

const Pick = createContext<(value: string) => void>(() => {});

export function Select({
  value,
  onValueChange,
  children,
}: {
  value?: string;
  onValueChange?: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <Pick.Provider value={onValueChange ?? (() => {})}>
      <div data-select={value ?? ""}>{children}</div>
    </Pick.Provider>
  );
}

export function SelectItem({
  value,
  disabled,
  children,
}: {
  value: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  const pick = useContext(Pick);
  return (
    <button
      type="button"
      data-item={value}
      disabled={disabled}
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
}));
