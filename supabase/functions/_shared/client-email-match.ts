/** Deterministic client lookup from participant email addresses. */

export interface ClientEmailRow {
  id: string;
  name: string;
  email?: string | null;
}

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Returns the client when the participants' emails belong to exactly one client (after excluding internal addresses such as the host).
 */
export function matchClientFromParticipantEmails(
  participantEmails: Iterable<string>,
  clients: Array<ClientEmailRow>,
  excludeEmails: Iterable<string> = [],
): ClientEmailRow | null {
  const excluded = new Set(
    [...excludeEmails]
      .map(normalizeEmail)
      .filter((email) => email.includes("@")),
  );
  // Clients can share an email, so each one keeps every client that has it.
  const idsByEmail = new Map<string, Array<string>>();
  for (const client of clients) {
    const email = client.email?.trim();
    if (email) {
      const key = normalizeEmail(email);
      idsByEmail.set(key, [...(idsByEmail.get(key) ?? []), client.id]);
    }
  }
  const matchedIds = new Set<string>();
  for (const raw of participantEmails) {
    const email = normalizeEmail(raw);
    if (!email.includes("@") || excluded.has(email)) {
      continue;
    }
    for (const id of idsByEmail.get(email) ?? []) {
      matchedIds.add(id);
    }
  }
  if (matchedIds.size !== 1) {
    return null;
  }
  const id = [...matchedIds][0];
  return clients.find((client) => client.id === id) ?? null;
}
