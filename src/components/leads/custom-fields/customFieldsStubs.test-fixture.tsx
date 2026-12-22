/** A Radix-free select stub for the lead custom fields characterization test: shows its value and one button per item. */
import { createContext, useContext, type ReactNode } from "react";

const PickContext = createContext<(v: string) => void>(() => undefined);

/** The select: shows its value and hands its change callback to the items. */
export function FakeSelect(props: {
  value?: string;
  onValueChange: (v: string) => void;
  children: ReactNode;
}) {
  return (
    <div data-select={String(props.value)}>
      <PickContext.Provider value={props.onValueChange}>
        {props.children}
      </PickContext.Provider>
    </div>
  );
}

/** A select item as a button that picks it. */
export function FakeSelectItem(props: { value: string; children: ReactNode }) {
  const pick = useContext(PickContext);
  return (
    <button data-item={props.value} onClick={() => pick(props.value)}>
      {props.children}
    </button>
  );
}

/** A plain wrapper standing in for trigger and content. */
export function FakePart(props: {
  id?: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div data-part={props.id ?? ""} className={props.className}>
      {props.children}
    </div>
  );
}

/** The value placeholder. */
export function FakeValue(props: { placeholder?: string }) {
  return <span data-placeholder={props.placeholder} />;
}
