/** What sits at the start of a demo row. */
export type MockLead = "avatar" | "done" | "todo" | "play" | "toggle";

export interface MockRow {
  title: string;
  lead?: MockLead;
  sub?: string;
  meta?: string;
  pill?: string;
  value?: string;
  /** Colours `value`: income and gains, or costs. */
  tone?: "up" | "down";
}

export interface MockKpi {
  label: string;
  value: string;
  tone?: "up" | "down";
}

export interface MockBubble {
  text: string;
  /** True for the business's own message. */
  mine: boolean;
}

/** Demo screens with invented names; none of this is customer data. */
export type ModuleMockData =
  | { kind: "rows"; rows: Array<MockRow>; note?: string }
  | { kind: "chat"; bubbles: Array<MockBubble>; note: string }
  | {
      kind: "stats";
      kpis: Array<MockKpi>;
      bars?: Array<number>;
      barsLabel?: string;
      rows?: Array<MockRow>;
    }
  | { kind: "document"; title: string; signer: string; rows: Array<MockRow> };
