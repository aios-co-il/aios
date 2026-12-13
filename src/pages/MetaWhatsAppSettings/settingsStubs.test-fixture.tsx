/** Stand-ins for the page's child panels: each shows the props it got. */

/** The serializable part of `props`. */
function shown(props: Record<string, unknown>): string {
  return JSON.stringify(props, (key, value) =>
    typeof value === "function" ? `fn:${key}` : value,
  );
}

/** A stand-in that renders its name and props. */
export function Stub({
  name,
  props,
}: {
  name: string;
  props: Record<string, unknown>;
}) {
  return <div data-stub={name}>{shown(props)}</div>;
}

/** The share dialog's stand-in, with a button that closes it. */
export function ShareStub(props: {
  onOpenChange: (open: boolean) => void;
  [key: string]: unknown;
}) {
  return (
    <div data-stub="share">
      {shown(props)}
      <button type="button" onClick={() => props.onOpenChange(true)}>
        stub keep
      </button>
      <button type="button" onClick={() => props.onOpenChange(false)}>
        stub close
      </button>
    </div>
  );
}
