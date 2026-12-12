/** Stub children for the weekly task board's characterization test: each shows its props and a button per callback. */
import { isValidElement, type ReactNode } from "react";
import { describe, log } from "./weeklyBoardWorld.test-fixture";

function show(name: string, v: unknown, path: string): ReactNode {
  if (typeof v === "function") {
    const f = v as (...args: Array<unknown>) => unknown;
    return (
      <button
        key={path}
        onClick={() => log(`${path} -> ${describe(f(`${path}-arg`, 7))}`)}
      >
        {path}
      </button>
    );
  }
  if (isValidElement(v)) {
    return (
      <section key={path} data-prop={path}>
        {v}
      </section>
    );
  }
  if (
    v &&
    typeof v === "object" &&
    describe(v).startsWith("{") &&
    !Array.isArray(v)
  ) {
    const o = v as Record<string, unknown>;
    return Object.keys(o)
      .sort()
      .map((k) => show(name, o[k], `${path}.${k}`));
  }
  return <i key={path}>{`${path}=${describe(v)}`}</i>;
}

/** A stub component named `name` that renders every prop. */
export function makeStub(name: string) {
  return function Stub(props: Record<string, unknown>) {
    return (
      <div data-stub={name}>
        {Object.keys(props)
          .sort()
          .map((k) => show(name, props[k], `${name}.${k}`))}
      </div>
    );
  };
}
