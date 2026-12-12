const OPTIONS = [1, 2, 3, 4, 5, 6, 8, 10];

/** How many tasks may run at once, next to how many run now. */
export function MaxParallelSelect({
  value,
  onChange,
  disabled,
  running,
}: {
  value: number;
  onChange: (n: number) => void;
  disabled: boolean;
  running: number;
}) {
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span>עד</span>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        disabled={disabled}
        className="rounded border bg-background px-1 py-0.5"
        aria-label="מקסימום משימות במקביל"
      >
        {OPTIONS.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
      <span>משימות רצות במקביל · {running} רצות עכשיו</span>
    </div>
  );
}
