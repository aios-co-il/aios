/** Stand-ins for the toolbar's Radix select and popover and the cmdk command list. */
import { createContext, useContext, type ReactNode } from "react";

type Kids = { children?: ReactNode };

const SelectCtx = createContext<{ onValueChange?: (v: string) => void }>({});

/** The select: its value, and a list of buttons, one per item. */
export function Select(
  props: Kids & {
    value: string;
    onValueChange: (v: string) => void;
    disabled?: boolean;
  },
) {
  return (
    <SelectCtx.Provider value={{ onValueChange: props.onValueChange }}>
      <div
        data-testid="select"
        data-value={props.value}
        data-disabled={String(props.disabled)}
      >
        {props.children}
      </div>
    </SelectCtx.Provider>
  );
}

/** A box that keeps its class name. */
export function Box(props: Kids & { className?: string }) {
  return <div className={props.className}>{props.children}</div>;
}

/** Renders its children as they are. */
export function Pass(props: Kids) {
  return <>{props.children}</>;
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

const PopCtx = createContext<{ open: boolean; set: (o: boolean) => void }>({
  open: false,
  set: () => undefined,
});

/** The popover: open state plus a close button that stands for an outside click. */
export function Popover(
  props: Kids & { open: boolean; onOpenChange: (o: boolean) => void },
) {
  return (
    <PopCtx.Provider value={{ open: props.open, set: props.onOpenChange }}>
      <div data-testid="popover" data-open={String(props.open)}>
        <button
          type="button"
          data-testid="pop-close"
          onClick={() => props.onOpenChange(false)}
        />
        {props.children}
      </div>
    </PopCtx.Provider>
  );
}

/** Clicking the trigger toggles the popover. */
export function PopoverTrigger(props: Kids) {
  const ctx = useContext(PopCtx);
  return (
    <span data-testid="pop-trigger" onClick={() => ctx.set(!ctx.open)}>
      {props.children}
    </span>
  );
}

/** The content, shown only while open. */
export function PopoverContent(
  props: Kids & { className?: string; align?: string; dir?: string },
) {
  const ctx = useContext(PopCtx);
  if (!ctx.open) {
    return null;
  }
  return (
    <div
      data-testid="pop-content"
      className={props.className}
      data-align={props.align}
      dir={props.dir}
    >
      {props.children}
    </div>
  );
}

/** The search field. */
export function CommandInput(props: { placeholder?: string }) {
  return <input data-testid="cmd-input" placeholder={props.placeholder} />;
}

/** A group with its heading. */
export function CommandGroup(props: Kids & { heading?: string }) {
  return (
    <div data-testid="cmd-group" data-heading={props.heading}>
      {props.children}
    </div>
  );
}

/** One command: a button that selects its value. */
export function CommandItem(
  props: Kids & { value: string; onSelect?: (v: string) => void },
) {
  return (
    <button
      type="button"
      data-testid="cmd-item"
      data-value={props.value}
      onClick={() => props.onSelect?.(props.value)}
    >
      {props.children}
    </button>
  );
}
