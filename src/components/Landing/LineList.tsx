import type { LandingLine } from "./landingContent";

interface LineListProps {
  lines: Array<LandingLine>;
  /** Number each line (01, 02…) for a sequence of steps. */
  numbered?: boolean;
}

/** Title-and-text rows separated by hairlines, in place of boxed cards. */
export function LineList({ lines, numbered = false }: LineListProps) {
  return (
    <ol className="mt-10">
      {lines.map((line, index) => (
        <li
          key={line.title}
          className="flex flex-wrap items-baseline gap-x-10 gap-y-2 border-t py-6"
        >
          {numbered && (
            <span dir="ltr" className="w-14 text-3xl font-black text-primary">
              {String(index + 1).padStart(2, "0")}
            </span>
          )}
          <h3 className="min-w-[min(240px,100%)] flex-1 text-2xl font-black">
            {line.title}
          </h3>
          <p className="min-w-[min(280px,100%)] flex-[2] text-lg leading-relaxed text-muted-foreground">
            {line.desc}
          </p>
        </li>
      ))}
    </ol>
  );
}
