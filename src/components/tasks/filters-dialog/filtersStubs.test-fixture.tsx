/** A plain stand-in for the Radix select: its items are buttons that pick their value. */
import { createContext, useContext, type ReactNode } from "react";

type Kids = { children?: ReactNode };

const SelectCtx = createContext<{
  value?: string;
  onValueChange?: (v: string) => void;
}>({});

export function Select(
  props: Kids & { value?: string; onValueChange?: (v: string) => void },
) {
  return (
    <SelectCtx.Provider
      value={{ value: props.value, onValueChange: props.onValueChange }}
    >
      <div data-select={props.value}>{props.children}</div>
    </SelectCtx.Provider>
  );
}

export function SelectTrigger(props: Kids) {
  return <div data-trigger="">{props.children}</div>;
}

export function SelectValue(props: { placeholder?: string }) {
  const ctx = useContext(SelectCtx);
  return <span data-value={ctx.value}>{props.placeholder}</span>;
}

export function SelectContent(props: Kids) {
  return <div data-content="">{props.children}</div>;
}

export function SelectItem(props: Kids & { value: string }) {
  const ctx = useContext(SelectCtx);
  return (
    <button
      type="button"
      data-item={props.value}
      onClick={() => ctx.onValueChange?.(props.value)}
    >
      {props.children}
    </button>
  );
}
