export const TEAM_MEMORY_SCOPES = ["short", "medium", "long"] as const;
export type TeamMemoryScope = (typeof TEAM_MEMORY_SCOPES)[number];

export const TEAM_MEMORY_SOURCES = [
  "lilo",
  "cto",
  "automator",
  "marketing",
  "cursor",
] as const;
export type TeamMemorySource = (typeof TEAM_MEMORY_SOURCES)[number];

export type TeamMemoryContext = {
  tenantId: string;
  userId: string;
  caller: string;
};

export type TeamMemoryItem = {
  scope: TeamMemoryScope;
  key: string;
  content: string;
  source: string;
  updated_at: string;
  expires_at: string | null;
};

export type TeamMemoryReadResult = {
  items: Array<TeamMemoryItem>;
  /** Every item that matched, the omitted ones included. */
  count: number;
  /** Items left out because the answer was too long. */
  omitted: number;
};

export type TeamMemoryWriteResult = {
  saved: true;
  scope: TeamMemoryScope;
  key: string;
  source: TeamMemorySource;
  expires_at: string | null;
};

export type TeamMemoryFinishResult = {
  finished: true;
  key: string;
  /** False when no open item had this subject; the outcome is saved either way. */
  closed_open_item: boolean;
};

export type TeamBriefResult = {
  /** What is new in the last Production release (release.latest). */
  latest_release: Array<TeamMemoryItem>;
  open: Array<TeamMemoryItem>;
  /** Open work nobody updated for days: it may be finished and never closed. */
  stale_open: Array<TeamMemoryItem>;
  recently_done: Array<TeamMemoryItem>;
  standing_rules: Array<TeamMemoryItem>;
  medium: Array<TeamMemoryItem>;
  short: Array<TeamMemoryItem>;
  /** Every live item, the omitted ones included. */
  count: number;
  /** Items left out because the answer was too long. */
  omitted: number;
  generated_at: string;
};

export type TeamMemoryToolDefinition = {
  name:
    | "team_memory_read"
    | "team_memory_write"
    | "team_memory_finish"
    | "team_brief";
  description: string;
  inputSchema: Record<string, unknown>;
};

const MAX_CONTENT_CHARS = 1000;
const KEY_PATTERN = /^[a-z0-9_./-]{1,64}$/;
const SHORT_TTL_MS = 36 * 60 * 60 * 1000;
const MEDIUM_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** Maps the trusted MCP caller label to one of the canonical project source tags. */
export function resolveSourceTag(caller: string): TeamMemorySource {
  const normalized = caller.trim().toLowerCase();

  if (normalized === "lilo" || normalized === "claude") {
    return "lilo";
  }
  for (const source of TEAM_MEMORY_SOURCES) {
    if (normalized === source) {
      return source;
    }
  }
  for (const source of TEAM_MEMORY_SOURCES) {
    if (normalized.includes(source)) {
      return source;
    }
  }
  return "lilo";
}

/** Computes the ISO expiry timestamp for a scope, or null for permanent long items. */
export function computeExpiresAt(
  scope: TeamMemoryScope,
  now: Date,
): string | null {
  if (scope === "short") {
    return new Date(now.getTime() + SHORT_TTL_MS).toISOString();
  }
  if (scope === "medium") {
    return new Date(now.getTime() + MEDIUM_TTL_MS).toISOString();
  }
  return null;
}

/** Type guard for the three valid memory horizons. */
export function isTeamMemoryScope(value: unknown): value is TeamMemoryScope {
  return value === "short" || value === "medium" || value === "long";
}

/** Validates an optional scope filter argument. */
export function parseOptionalScope(
  value: unknown,
): TeamMemoryScope | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (!isTeamMemoryScope(value)) {
    throw new Error(
      `team_memory_read: scope must be short, medium or long, got ${String(value)}`,
    );
  }
  return value;
}

/** Validates a required scope argument for writes. */
export function parseRequiredScope(value: unknown): TeamMemoryScope {
  if (!isTeamMemoryScope(value)) {
    throw new Error(
      `team_memory_write: scope must be short, medium or long, got ${String(value)}`,
    );
  }
  return value;
}

/** Validates a required key argument matching the DB check constraint. */
export function parseRequiredKey(
  value: unknown,
  tool = "team_memory_write",
): string {
  const key = typeof value === "string" ? value.trim() : "";
  if (!KEY_PATTERN.test(key)) {
    throw new Error(`${tool}: key ${key} must be 1-64 of a-z 0-9 _ . / -`);
  }
  return key;
}

/** Validates a required content argument matching the DB check constraint. */
export function parseRequiredContent(
  value: unknown,
  label = "team_memory_write: content",
): string {
  const content = typeof value === "string" ? value.trim() : "";
  if (content.length < 1 || content.length > MAX_CONTENT_CHARS) {
    throw new Error(`${label} must be 1-${MAX_CONTENT_CHARS} characters`);
  }
  return content;
}

/** Parses an optional non-empty trimmed string argument. */
export function parseOptionalString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
