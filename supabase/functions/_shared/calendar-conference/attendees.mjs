/** Attendee emails for Carmen's calendar tools: normalize, collect from tool arguments, merge without dropping guests. */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;

export function normalizeEmail(value) {
  const email = String(value || "")
    .trim()
    .toLowerCase();
  return EMAIL_RE.test(email) ? email : "";
}

export function collectExtraAttendeeEmails(args) {
  const out = [];
  function push(raw) {
    if (Array.isArray(raw)) {
      for (const item of raw) {
        push(item);
      }
      return;
    }
    if (raw && typeof raw === "object") {
      const email = normalizeEmail(raw.email);
      if (email) {
        out.push(email);
      }
      return;
    }
    const text = String(raw || "");
    for (const part of text.split(/[,\s;]+/)) {
      const email = normalizeEmail(part);
      if (email) {
        out.push(email);
      }
    }
  }

  push(args?.add_attendee_emails);
  push(args?.attendee_emails);
  push(args?.attendee_email);
  push(args?.carmen_email);
  return [...new Set(out)];
}

export function mergeAttendees(existing, extraEmails, extraNamed = []) {
  const byEmail = new Map();
  for (const row of existing || []) {
    const email = normalizeEmail(row?.email);
    if (!email) {
      continue;
    }
    byEmail.set(email, { ...row, email });
  }
  for (const named of extraNamed) {
    const email = normalizeEmail(named?.email);
    if (!email || byEmail.has(email)) {
      continue;
    }
    byEmail.set(email, {
      email,
      ...(named.displayName ? { displayName: String(named.displayName) } : {}),
    });
  }
  for (const email of extraEmails || []) {
    const normalized = normalizeEmail(email);
    if (!normalized || byEmail.has(normalized)) {
      continue;
    }
    byEmail.set(normalized, { email: normalized });
  }
  return [...byEmail.values()];
}

export function mergeNamedPrimaryAttendee(
  primaryEmail,
  primaryName,
  extraEmails,
  extraNamed = [],
) {
  return mergeAttendees([], extraEmails, [
    {
      email: primaryEmail,
      ...(primaryName ? { displayName: String(primaryName) } : {}),
    },
    ...(extraNamed || []),
  ]);
}
