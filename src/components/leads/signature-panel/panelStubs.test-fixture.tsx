/** Stand-ins for the panel's Radix select, share buttons and send dialog. */
import { createContext, useContext, type ReactNode } from "react";
import { out } from "./panelWorld.test-fixture";

const SelectCtx = createContext<{ onValueChange?: (v: string) => void }>({});

/** The select: a list of buttons, one per item. */
export function Select(props: {
  value: string;
  onValueChange: (v: string) => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <SelectCtx.Provider value={{ onValueChange: props.onValueChange }}>
      <div
        data-testid="select"
        data-value={props.value}
        data-disabled={String(!!props.disabled)}
      >
        {props.children}
      </div>
    </SelectCtx.Provider>
  );
}

/** Renders its children as they are. */
export function Pass(props: { children?: ReactNode }) {
  return <>{props.children}</>;
}

/** Shows the placeholder. */
export function SelectValue(props: { placeholder?: string }) {
  return <span data-testid="select-value">{props.placeholder}</span>;
}

/** One option: a button that picks its value unless disabled. */
export function SelectItem(props: {
  value: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  const ctx = useContext(SelectCtx);
  return (
    <button
      type="button"
      data-testid="select-item"
      disabled={props.disabled}
      onClick={() => ctx.onValueChange?.(props.value)}
    >
      {props.children}
    </button>
  );
}

/** The share buttons: show what they would share. */
export function ShareStub(props: Record<string, unknown>) {
  return <div data-testid="share" data-props={JSON.stringify(props)} />;
}

/** The send dialog: shows its props; buttons report a send or close it. */
export function SendDialogStub(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (result: {
    signingLinks: Array<{ name: string; email: string; url: string }>;
  }) => void;
  [key: string]: unknown;
}) {
  const { onOpenChange, onSuccess, ...shown } = props;
  return (
    <div data-testid="send-dialog" data-props={JSON.stringify(shown)}>
      <button
        type="button"
        data-testid="dialog-sent"
        onClick={() => {
          out.log.push("dialog sent");
          onSuccess({
            signingLinks: [
              { name: "דנה", email: "d@x.co", url: "https://app.test/sign/a" },
              { name: "", email: "", url: "https://app.test/sign/b" },
            ],
          });
        }}
      />
      <button
        type="button"
        data-testid="dialog-close"
        onClick={() => onOpenChange(false)}
      />
    </div>
  );
}
