/** Stand-ins for the contact picker's Radix popover and select. */
import { createContext, useContext, type ReactNode } from "react";

type Kids = { children?: ReactNode };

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

const SelCtx = createContext<(v: string) => void>(() => undefined);

/** The select: shows its value and offers one button per item. */
export function Select(
  props: Kids & { value: string; onValueChange: (v: string) => void },
) {
  return (
    <SelCtx.Provider value={props.onValueChange}>
      <div data-testid="select" data-value={props.value}>
        {props.children}
      </div>
    </SelCtx.Provider>
  );
}

/** Wrappers that only pass their children through. */
export function SelectPart(props: Kids & { className?: string }) {
  return <div className={props.className}>{props.children}</div>;
}

/** One option, as a button that picks it. */
export function SelectItem(props: Kids & { value: string }) {
  const set = useContext(SelCtx);
  return (
    <button
      type="button"
      data-testid={`opt-${props.value}`}
      onClick={() => set(props.value)}
    >
      {props.children}
    </button>
  );
}
