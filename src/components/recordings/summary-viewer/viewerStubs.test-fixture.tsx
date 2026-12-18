/** Stubs for the summary viewer: markdown, share dialog and dialog shell. */
import type { ReactNode } from "react";

/** Stands in for ReplyMarkdown. */
export function MarkdownStub({ children }: { children: string }) {
  return <pre data-md>{children}</pre>;
}

/** Stands in for ShareSummaryDialog. */
export function ShareStub(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recording: unknown;
  tenantId: string;
}) {
  return (
    <div
      data-share={JSON.stringify([props.open, props.recording, props.tenantId])}
    >
      <button
        type="button"
        data-testid="share-close"
        onClick={() => props.onOpenChange(false)}
      />
    </div>
  );
}

/** Stands in for Dialog. */
export function DialogStub(props: {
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
export function Box({
  children,
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}
