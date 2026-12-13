/** Stand-ins for the tag selector's Radix popover and the tags manager dialog. */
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

/** The tags manager: shows its props and can close itself. */
export function TagsManagerStub(props: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  showTrigger?: boolean;
}) {
  return (
    <div
      data-testid="tags-manager"
      data-open={String(props.open)}
      data-trigger={String(props.showTrigger)}
    >
      <button
        type="button"
        data-testid="manager-close"
        onClick={() => props.onOpenChange(false)}
      />
    </div>
  );
}
