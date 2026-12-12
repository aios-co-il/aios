/** Stubs for the dialog and alert dialog: always rendered inline, with buttons that call their handlers. */
import type { ReactNode } from "react";
import { out } from "./eventEditWorld.test-fixture";

type Kids = { children?: ReactNode; className?: string; dir?: string };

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

/** A plain box for the dialog parts. */
export function Box({ children, className, dir }: Kids) {
  return (
    <div className={className} dir={dir}>
      {children}
    </div>
  );
}

/** Stands in for AlertDialogAction. */
export function AlertAction(props: {
  onClick?: () => void;
  children?: ReactNode;
}) {
  return (
    <button type="button" data-testid="alert-action" onClick={props.onClick}>
      {props.children}
    </button>
  );
}

/** Stands in for AlertDialogCancel. */
export function AlertCancel({ children }: Kids) {
  return (
    <button
      type="button"
      data-testid="alert-cancel"
      onClick={() => out.log.push("alert cancel")}
    >
      {children}
    </button>
  );
}
