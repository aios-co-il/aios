import type { ComponentProps, PropsWithChildren } from "react";
import type { Calendar } from "@/components/ui/calendar";
import { calendarState } from "./dateRangeState.test-fixture";

type CalendarProps = ComponentProps<typeof Calendar>;

/** A calendar stand-in: shows its props and picks calendarState.pick. */
export function CalendarStub(props: CalendarProps) {
  const index = props.initialFocus ? 0 : 1;
  calendarState.latest[index] = props;
  const selected =
    props.mode === "single" && props.selected instanceof Date
      ? props.selected.toISOString()
      : "none";
  return (
    <button
      data-selected={selected}
      onClick={(event) => {
        if (props.mode === "single") {
          const date = new Date(calendarState.pick);
          props.onSelect?.(date, date, {}, event);
        }
      }}
    >
      pick {index}
    </button>
  );
}

/** A wrapper that always renders its children (menus and popovers open). */
export function OpenWrapper({ children }: PropsWithChildren) {
  return <div>{children}</div>;
}

/** A menu item that keeps its click handler. */
export function MenuItemStub({
  children,
  onClick,
  className,
}: PropsWithChildren<{ onClick?: () => void; className?: string }>) {
  return (
    <div role="menuitem" className={className} onClick={onClick}>
      {children}
    </div>
  );
}
