import type { ReactNode } from "react";
import { MockRows } from "./MockRows";
import type { MockBubble, MockKpi, ModuleMockData } from "./moduleMockTypes";
import { cn } from "@/lib/utils";

interface ModuleMockProps {
  title: string;
  mock: ModuleMockData;
}

/** A small demo screen of one module, on a soft green backdrop. */
export function ModuleMock({ title, mock }: ModuleMockProps) {
  return (
    <div
      role="img"
      aria-label={`המחשה של מסך ${title} במערכת`}
      className="rounded-2xl bg-primary/10 p-3 text-xs md:p-5"
    >
      <div className="overflow-hidden rounded-xl bg-background shadow-elevation-2">
        <div className="flex items-center justify-between border-b bg-card px-3 py-2">
          <strong className="font-black">{title}</strong>
          <span className="text-[10px] text-muted-foreground">המחשה</span>
        </div>
        <div className="flex flex-col gap-2 p-3">{renderMock(mock)}</div>
      </div>
    </div>
  );
}

/** Picks the layout for this kind of demo screen. */
function renderMock(mock: ModuleMockData): ReactNode {
  switch (mock.kind) {
    case "rows":
      return (
        <>
          <MockRows rows={mock.rows} />
          {mock.note && <MockNote>{mock.note}</MockNote>}
        </>
      );
    case "chat":
      return (
        <>
          {mock.bubbles.map((bubble) => (
            <ChatBubble key={bubble.text} bubble={bubble} />
          ))}
          <span className="self-center text-muted-foreground">{mock.note}</span>
        </>
      );
    case "stats":
      return (
        <>
          <div className="flex flex-wrap gap-2">
            {mock.kpis.map((kpi) => (
              <KpiTile key={kpi.label} kpi={kpi} />
            ))}
          </div>
          {mock.bars && <BarChart bars={mock.bars} label={mock.barsLabel} />}
          {mock.rows && <MockRows rows={mock.rows} />}
        </>
      );
    case "document":
      return (
        <>
          <div className="flex flex-col gap-2 rounded-lg border bg-card p-3">
            <strong className="font-black">{mock.title}</strong>
            <span className="h-1.5 rounded bg-muted" />
            <span className="h-1.5 w-5/6 rounded bg-muted" />
            <span className="h-1.5 w-3/5 rounded bg-muted" />
            <span className="mt-1 self-end border-b-2 border-foreground px-3.5 py-1 italic text-primary">
              {mock.signer}
            </span>
          </div>
          <MockRows rows={mock.rows} />
        </>
      );
  }
}

/** One message in the demo WhatsApp thread. */
function ChatBubble({ bubble }: { bubble: MockBubble }) {
  return (
    <p
      className={cn(
        "max-w-[78%] rounded-lg border px-2.5 py-1.5",
        bubble.mine
          ? "self-start border-primary/30 bg-primary/15"
          : "self-end bg-card",
      )}
    >
      {bubble.text}
    </p>
  );
}

/** A headline number with its label. */
function KpiTile({ kpi }: { kpi: MockKpi }) {
  return (
    <div className="flex min-w-[70px] flex-1 flex-col gap-1 rounded-lg border bg-card px-2.5 py-2">
      <span className="text-muted-foreground">{kpi.label}</span>
      <strong
        dir="ltr"
        className={cn(
          "text-end text-sm font-black",
          kpi.tone === "up" && "text-primary",
          kpi.tone === "down" && "text-destructive",
        )}
      >
        {kpi.value}
      </strong>
    </div>
  );
}

/** Weekly bars rising toward the latest week. */
function BarChart({ bars, label }: { bars: Array<number>; label?: string }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border bg-card p-2.5">
      {label && <span className="text-muted-foreground">{label}</span>}
      <div className="flex h-16 items-end gap-1.5">
        {bars.map((height, index) => (
          <span
            key={index}
            style={{ height: `${height}%`, opacity: 0.45 + index * 0.07 }}
            className="flex-1 rounded-t bg-primary"
          />
        ))}
      </div>
    </div>
  );
}

/** A quiet line under the rows, such as a transcript excerpt. */
function MockNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border bg-card px-2.5 py-2 leading-relaxed text-muted-foreground">
      {children}
    </p>
  );
}
