/** The arguments a tools/call request passes, as the client sent them. */
export type ToolArgs = Record<string, any>;

/** Who the call acts for, as resolveContext found from the bearer. */
export type ToolCtx = { tenantId: string | null; agentId: string | null };
