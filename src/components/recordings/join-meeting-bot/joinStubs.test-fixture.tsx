/** Stand-ins for the dialog shell and the Radix selects: every option is a button. */
import { createContext, useContext, type ReactNode } from "react";

type Kids = { children?: ReactNode; className?: string };

const SelectCtx = createContext<{ onValueChange?: (v: string) => void }>({});

/** The select: its value, and a list of buttons, one per item. */
export function Select(
  props: Kids & { value: string; onValueChange: (v: string) => void },
) {
  return (
    <SelectCtx.Provider value={{ onValueChange: props.onValueChange }}>
      <div data-testid="select" data-value={props.value}>
        {props.children}
      </div>
    </SelectCtx.Provider>
  );
}

/** A box that keeps its class name. */
export function Box(props: Kids) {
  return <div className={props.className}>{props.children}</div>;
}

/** Shows the placeholder. */
export function SelectValue(props: { placeholder?: string }) {
  return <span data-testid="select-value">{props.placeholder}</span>;
}

/** One option: a button that picks its value. */
export function SelectItem(props: Kids & { value: string }) {
  const ctx = useContext(SelectCtx);
  return (
    <button
      type="button"
      data-testid="select-item"
      data-value={props.value}
      onClick={() => ctx.onValueChange?.(props.value)}
    >
      {props.children}
    </button>
  );
}

/** Stands in for Dialog. */
export function Dialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children?: ReactNode;
}) {
  if (!props.open) {
    return <div data-dialog="closed" />;
  }
  return (
    <div data-dialog="open">
      <button
        type="button"
        data-testid="dialog-x"
        onClick={() => props.onOpenChange(false)}
      />
      {props.children}
    </div>
  );
}
