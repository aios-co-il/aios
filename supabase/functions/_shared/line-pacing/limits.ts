/** The longest one send waits for its line; a caller's own timeout adds it. */
export const MAX_LINE_WAIT_MS = 45_000;

/**
 * What all sends of one function instance may wait within WAIT_WINDOW_MS, so a
 * request that sends many messages still answers before the platform's 150
 * seconds. A send past it goes to Green API at once, whose own queue keeps the
 * line's fixed gap (delaySendMessagesMilliseconds).
 */
export const WAIT_BUDGET_MS = 90_000;
export const WAIT_WINDOW_MS = 100_000;

/** How long to wait for the database's answer about the line. */
export const RESERVE_TIMEOUT_MS = 5_000;
