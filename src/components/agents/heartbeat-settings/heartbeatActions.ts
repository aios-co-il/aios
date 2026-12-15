import { z } from "zod";

const text = z.string().optional().catch(undefined);

const heartbeatAction = z.object({ type: z.string(), task_title: text });

/** The heartbeat panel displays known action and task labels only. */
export function readHeartbeatActions(value: unknown) {
  return z
    .array(z.unknown())
    .catch([])
    .parse(value)
    .flatMap((raw) => {
      const p = heartbeatAction.safeParse(raw);

      return p.success ? [p.data] : [];
    });
}
