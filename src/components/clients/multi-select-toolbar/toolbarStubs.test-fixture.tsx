/** An uncontrolled stand-in for the toolbar's Radix popovers. */
import { createContext, useContext, useState, type ReactNode } from "react";

type Kids = { children?: ReactNode };

const PopCtx = createContext<{ open: boolean; set: (o: boolean) => void }>({
  open: false,
  set: () => undefined,
});

/** The popover keeps its own open state, as Radix does when uncontrolled. */
export function Popover(props: Kids) {
  const [open, set] = useState(false);
  return (
    <PopCtx.Provider value={{ open, set }}>
      <div data-testid="popover" data-open={String(open)}>
        {props.children}
      </div>
    </PopCtx.Provider>
  );
}

/** Clicking the trigger toggles the popover. */
export function PopoverTrigger(props: Kids & { asChild?: boolean }) {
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
