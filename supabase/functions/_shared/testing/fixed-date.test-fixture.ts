/** A Date constructor that fixes only absent dates and Date.now(), retaining every overload. */
export function fixedDate(
  DateType: DateConstructor,
  milliseconds: number,
): DateConstructor {
  return new Proxy(DateType, {
    construct(target, args) {
      return Reflect.construct(target, args.length ? args : [milliseconds]);
    },
    get(target, key, receiver) {
      return key === "now"
        ? () => milliseconds
        : Reflect.get(target, key, receiver);
    },
  });
}
