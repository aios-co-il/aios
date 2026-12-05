import { Check, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MockLead, MockRow } from "./moduleMockTypes";

/** The list rows most demo screens are made of. */
export function MockRows({ rows }: { rows: Array<MockRow> }) {
  return (
    <>
      {rows.map((row) => (
        <div
          key={row.title}
          className="flex items-center justify-between gap-2 rounded-lg border bg-card px-2.5 py-2"
        >
          <span className="flex min-w-0 items-center gap-2">
            {row.lead && row.lead !== "toggle" && (
              <RowLead lead={row.lead} title={row.title} />
            )}
            <span className="flex min-w-0 flex-col gap-0.5">
              <strong className="font-bold">{row.title}</strong>
              {row.sub && (
                <span className="text-muted-foreground">{row.sub}</span>
              )}
            </span>
          </span>
          {row.meta && (
            <span className="text-muted-foreground">{row.meta}</span>
          )}
          {row.pill && (
            <span className="whitespace-nowrap rounded-full bg-primary/10 px-2 py-0.5 font-bold text-primary">
              {row.pill}
            </span>
          )}
          {row.value && (
            <strong
              dir="ltr"
              className={cn(
                row.tone === "down" ? "text-destructive" : "text-primary",
              )}
            >
              {row.value}
            </strong>
          )}
          {row.lead === "toggle" && <ToggleOn />}
        </div>
      ))}
    </>
  );
}

/** The marker at the start of a row: initial, checkbox or play button. */
function RowLead({
  lead,
  title,
}: {
  lead: Exclude<MockLead, "toggle">;
  title: string;
}) {
  if (lead === "avatar") {
    return (
      <span
        aria-hidden="true"
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 font-black text-primary"
      >
        {title[0]}
      </span>
    );
  }

  if (lead === "play") {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
        <Play className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
      </span>
    );
  }

  return (
    <span
      className={cn(
        "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full",
        lead === "done"
          ? "bg-primary text-primary-foreground"
          : "border-2 border-muted-foreground/40",
      )}
    >
      {lead === "done" && (
        <Check className="h-2.5 w-2.5" strokeWidth={4} aria-hidden="true" />
      )}
    </span>
  );
}

/** A switched-on automation toggle. */
function ToggleOn() {
  return (
    <span
      aria-hidden="true"
      className="flex h-4 w-7 shrink-0 items-center rounded-full bg-primary p-0.5"
    >
      <span className="h-3 w-3 rounded-full bg-background" />
    </span>
  );
}
