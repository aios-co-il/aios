/** The "create task" action's settings, as the flow stores them. */
export interface TaskActionConfig {
  task_title_template?: string;
  task_notes_template?: string;
  task_priority?: number;
  task_due_days?: number | null;
  default_agency_id?: string;
  default_campaigner_id?: string;
}

/** Sets one setting of the step. */
export type ConfigChange = (key: string, value: unknown) => void;
