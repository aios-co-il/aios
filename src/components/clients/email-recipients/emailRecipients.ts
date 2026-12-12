/** Email rules and selection updates shared by the recipients selector. */

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Trims and lower-cases an email. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export interface EmailOption {
  email: string;
  label: string;
  icon?: string;
}

export type EmailsUpdater =
  Array<string> | ((prev: Array<string>) => Array<string>);

/**
 * Options with a valid email, normalized and deduped (otherwise several
 * empty-email options all get toggled together), and the ones without.
 */
export function splitEmailOptions(options: Array<EmailOption>) {
  const seen = new Set<string>();
  const validOptions: Array<EmailOption> = [];
  for (const opt of options) {
    const email = normalizeEmail(opt.email || "");
    if (!email || !EMAIL_REGEX.test(email)) {
      continue;
    }
    if (seen.has(email)) {
      continue;
    }
    seen.add(email);
    validOptions.push({ ...opt, email });
  }

  const invalidOptions = options.filter((opt) => {
    const email = normalizeEmail(opt.email || "");
    return !email || !EMAIL_REGEX.test(email);
  });

  return { validOptions, invalidOptions };
}

/** Adds the email to the selection, or removes it when already there. */
export function toggledEmails(prev: Array<string>, email: string) {
  const normalized = normalizeEmail(email);
  const has = prev.some((e) => normalizeEmail(e) === normalized);
  if (has) {
    return prev.filter((e) => normalizeEmail(e) !== normalized);
  }
  return [...prev, normalized];
}

/** The selection without the email. */
export function withoutEmail(prev: Array<string>, email: string) {
  const normalized = normalizeEmail(email);
  return prev.filter((e) => normalizeEmail(e) !== normalized);
}

/** The selection with an already-normalized email, unless it is there. */
export function withEmail(prev: Array<string>, email: string) {
  if (prev.some((e) => normalizeEmail(e) === email)) {
    return prev;
  }
  return [...prev, email];
}
