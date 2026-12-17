/** An action recorded by one tenant heartbeat pass. */
export type HeartbeatAction = {
  type: string;
  task_id: string;
  task_title?: string;
  ok?: boolean;
  error?: string;
};
