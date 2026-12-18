/** Seeded board, mutations and actions fakes for the weekly task board's characterization test. */
export { pick, rng } from "../backlog-panel/backlogWorld.test-fixture";
import { pick } from "../backlog-panel/backlogWorld.test-fixture";

/** The run's log and the seeded collaborators the mocks hand out. */
export const world = {
  log: [] as Array<string>,
  board: {} as Record<string, unknown>,
  mutations: {} as Record<string, unknown>,
  actions: {} as Record<string, unknown>,
  taskParam: null as string | null,
};

/** Appends one line to the run's log. */
export function log(line: string): void {
  world.log.push(line);
}

/** A fake callback that logs its name and arguments. */
export function fake(name: string): (...args: Array<unknown>) => void {
  return (...args) => log(`${name}(${describe(args)})`);
}

/** A timezone-independent label for a local date. */
export function day(d: unknown): string {
  if (!(d instanceof Date)) {
    return String(d);
  }
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} ${d.getHours()}:${d.getMinutes()}`;
}

/** Describes a value, naming the seeded collaborators by role. */
export function describe(v: unknown): string {
  if (v === world.board) {
    return "<board>";
  }
  if (v === world.mutations) {
    return "<mutations>";
  }
  if (v === world.actions) {
    return "<actions>";
  }
  if (v instanceof Date) {
    return day(v);
  }
  if (typeof v === "function") {
    return fnName(v);
  }
  if (Array.isArray(v)) {
    return `[${v.map(describe).join(",")}]`;
  }
  if (v && typeof v === "object") {
    const keys = Object.keys(v).sort();
    const o = v as Record<string, unknown>;
    return `{${keys.map((k) => `${k}:${describe(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(v) ?? "undefined";
}

function fnName(f: unknown): string {
  for (const [role, o] of Object.entries({
    board: world.board,
    actions: world.actions,
  })) {
    const hit = Object.keys(o).find((k) => o[k] === f);
    if (hit) {
      return `${role}.${hit}`;
    }
  }
  return "fn";
}

/** Seeds the board, mutations, actions and the ?task= parameter for one run. */
export function seedWorld(r: () => number): void {
  const n = Math.floor(r() * 5);
  const tasks = Array.from({ length: n }, (_, i) => ({
    id: `t${i}`,
    title: `task ${i} ${Math.floor(r() * 100)}`,
  }));
  world.taskParam = pick(r, [null, "t1", "zz"]);
  world.board = {
    tasks,
    currentDate: new Date(2026, 11, 1 + Math.floor(r() * 28), 9),
    dateRange: { start: `s${Math.floor(r() * 9)}`, end: "e" },
    filters: { showAllRecurring: pick(r, [true, false]), status: "all" },
    activeTaskId: pick(r, [null, "t0", "t3", "nope"]),
    viewMode: pick(r, ["chat", "day", "week", "month"]),
    calendarStatus: pick(r, [null, undefined, { ok: true }, ""]),
    calendarConnected: pick(r, [true, false]),
    isViewingAs: pick(r, [true, false]),
    viewAsUserName: pick(r, ["דנה", "Avi", ""]),
    connectingCalendar: pick(r, [true, false]),
    handleConnectCalendar: fake("handleConnectCalendar"),
    chatListSearch: pick(r, ["", "abc", "משימה"]),
    setChatListSearch: fake("setChatListSearch"),
  };
  world.mutations = {
    syncToCalendar: {
      isPending: pick(r, [true, false]),
      mutate: fake("syncToCalendar.mutate"),
    },
  };
  world.actions = Object.fromEntries(
    [
      "dragStart",
      "dragEnd",
      "changeViewMode",
      "goToPrev",
      "goToNext",
      "goToToday",
      "openFiltersDialog",
    ].map((k) => [k, fake(`actions.${k}`)]),
  );
}
