/**
 * Plain stand-ins for the Radix select and sheet and for the child config
 * components, so the StepConfigPanel characterization test can render every
 * branch in jsdom, click every choice and record every callback.
 */
import { createContext, useContext, type ReactNode } from "react";

type Props = { children?: ReactNode; [key: string]: unknown };

const SelectChange = createContext<(value: string) => void>(() => {});

export function Select({ value, onValueChange, children }: Props) {
  return (
    <SelectChange.Provider value={onValueChange as (value: string) => void}>
      <div data-select={String(value)}>{children}</div>
    </SelectChange.Provider>
  );
}

export function SelectItem({ value, children }: Props) {
  const change = useContext(SelectChange);
  return (
    <button
      type="button"
      data-item={String(value)}
      onClick={() => change(String(value))}
    >
      {children}
    </button>
  );
}

export function Part({ children, placeholder, className }: Props) {
  return (
    <div
      data-part={String(className ?? "")}
      data-placeholder={String(placeholder ?? "")}
    >
      {children}
    </div>
  );
}

export function Sheet({ open, onOpenChange, children }: Props) {
  const change = onOpenChange as (open: boolean) => void;
  return (
    <div data-sheet={String(open)}>
      <button type="button" data-sheet-close onClick={() => change(false)} />
      <button type="button" data-sheet-open onClick={() => change(true)} />
      {children}
    </div>
  );
}
