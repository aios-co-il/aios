/** Module stand-ins the StepConfigPanel characterization test mocks in. */
import { createElement } from "react";
import { Part, Select, SelectItem, Sheet } from "./panelStubs.test-fixture";
import { CLIENTS, log, world } from "./panelWorld.test-fixture";

export const selectModule = {
  Select,
  SelectItem,
  SelectContent: Part,
  SelectGroup: Part,
  SelectLabel: Part,
  SelectSeparator: Part,
  SelectTrigger: Part,
  SelectValue: Part,
};

export const sheetModule = {
  Sheet,
  SheetContent: Part,
  SheetHeader: Part,
  SheetTitle: Part,
};

export const tenantModule = {
  useCurrentTenant: () => ({
    tenant: world.tenantId ? { id: world.tenantId } : null,
  }),
};

export const clipboardModule = {
  copyToClipboard: async (...args: Array<unknown>) => {
    log.push(`copy ${JSON.stringify(args)}`);
  },
};

function chain(table: string): unknown {
  const proxy: unknown = new Proxy(
    {},
    {
      get(_target, prop: string) {
        if (prop === "then") {
          return (resolve: (value: unknown) => void) =>
            resolve({ data: table === "clients" ? CLIENTS : [], error: null });
        }
        return (...args: Array<unknown>) => {
          log.push(`db ${table}.${prop}${JSON.stringify(args)}`);
          return proxy;
        };
      },
    },
  );
  return proxy;
}

export const supabaseModule = {
  supabase: { from: (table: string) => chain(table) },
};

/** Arguments a stub passes back through each callback prop, one click each. */
const CALLBACK_ARGS: Record<string, Array<Array<unknown>>> = {
  onConfigChange: [
    ["stub_key", "stub_value"],
    ["stub_flag", true],
  ],
  onChange: [
    ["stub_key", 3],
    ["response_status:new"],
    ["pipeline_stage:st-1"],
    [true],
  ],
  onBulkConfigChange: [[{ bulk_a: "x", bulk_b: null }]],
  onOpenChange: [[true], [false]],
};

function describeProp(value: unknown): unknown {
  if (typeof value === "function") {
    return "fn";
  }
  return value === undefined ? "undefined" : value;
}

/** A child config component replaced by its props and one button per callback call. */
function stubComponent(name: string) {
  function Stub(props: Record<string, unknown>) {
    const keys = Object.keys(props).sort();
    const shown = keys.map((key) => [key, describeProp(props[key])]);
    const buttons = keys
      .filter((key) => typeof props[key] === "function")
      .flatMap((key) =>
        (CALLBACK_ARGS[key] ?? [["stub"]]).map((args, index) =>
          createElement("button", {
            key: `${key}-${index}`,
            type: "button",
            "data-stub-call": `${name}.${key}`,
            onClick: () =>
              (props[key] as (...a: Array<unknown>) => void)(...args),
          }),
        ),
      );
    return createElement(
      "div",
      { "data-stub": name, "data-props": JSON.stringify(shown) },
      buttons,
    );
  }
  return Stub;
}

/** A module whose named (and optionally default) exports are stubs. */
export function stubs(names: Array<string>, defaultName?: string) {
  const mod: Record<string, unknown> = Object.fromEntries(
    names.map((name) => [name, stubComponent(name)]),
  );
  if (defaultName) {
    mod.default = stubComponent(defaultName);
  }
  return mod;
}
