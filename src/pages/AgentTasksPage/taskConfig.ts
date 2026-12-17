import { z } from "zod";

const text = z.string().optional().catch(undefined);

const subtask = z.object({ title: z.string(), description: text });

/** Parallel dispatch accepts titled subtasks, never arbitrary JSON entries. */
export function readParallelSubtasks(value: unknown) {
  return z.array(subtask).parse(value ?? []);
}

/** Skill IDs are strings in the stored task configuration. */
export function readTaskSkills(value: unknown) {
  return z.array(z.string()).catch([]).parse(value);
}
