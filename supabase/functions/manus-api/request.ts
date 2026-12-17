type ManusTaskBody = {
  prompt: unknown;
  agentProfile: unknown;
  taskMode?: unknown;
  connectors?: unknown;
  attachments?: unknown;
};

type ManusMessageBody = {
  message: unknown;
  agentProfile?: unknown;
  connectors?: unknown;
};

/** Construct the existing create-task wire body without altering forwarded values. */
export function taskRequest({
  prompt,
  agentProfile,
  taskMode,
  connectors,
  attachments,
}: ManusTaskBody) {
  const taskBody: ManusTaskBody = {
    prompt,
    agentProfile: agentProfile || "manus-1.6",
  };
  if (taskMode) {
    taskBody.taskMode = taskMode;
  }
  if (connectors) {
    taskBody.connectors = connectors;
  }
  if (attachments) {
    taskBody.attachments = attachments;
  }

  return taskBody;
}

/** Construct the existing task-message wire body without altering forwarded values. */
export function messageRequest({
  message,
  agentProfile,
  connectors,
}: ManusMessageBody) {
  const msgBody: ManusMessageBody = { message };
  if (agentProfile) {
    msgBody.agentProfile = agentProfile;
  }
  if (connectors) {
    msgBody.connectors = connectors;
  }

  return msgBody;
}
