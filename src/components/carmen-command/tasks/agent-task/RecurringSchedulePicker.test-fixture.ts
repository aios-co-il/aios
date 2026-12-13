import { Children, createElement, type ReactNode } from "react";

/** A native <select> standing in for the Radix one, so tests can pick values. */
function Select({
  value,
  onValueChange,
  children,
}: {
  value: string;
  onValueChange: (value: string) => void;
  children: ReactNode;
}) {
  return createElement(
    "select",
    {
      value,
      onChange: (e: { target: { value: string } }) =>
        onValueChange(e.target.value),
    },
    Children.toArray(children),
  );
}

function Pass({ children }: { children?: ReactNode }) {
  return createElement("optgroup", { label: "items" }, children);
}

function Nothing() {
  return null;
}

function SelectItem({
  value,
  children,
}: {
  value: string;
  children: ReactNode;
}) {
  return createElement("option", { value }, children);
}

export const selectMock = {
  Select,
  SelectContent: Pass,
  SelectTrigger: Nothing,
  SelectValue: Nothing,
  SelectItem,
};
