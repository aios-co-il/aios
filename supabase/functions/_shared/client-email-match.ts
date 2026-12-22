/** Deterministic client lookup from participant email addresses. */

export interface ClientEmailRow {
  id: string;
  name: string;
  email: string | null;
}

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Returns the client when exactly one distinct client email appears among
 * participants (after excluding internal addresses such as the host).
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
  const clientByEmail = new Map<string, ClientEmailRow>();
  for (const client of clients) {
    const email = client.email?.trim();
    if (email) {
      clientByEmail.set(normalizeEmail(email), client);
    }
  }
  const matchedIds = new Set<string>();
  for (const raw of participantEmails) {
    const email = normalizeEmail(raw);
    if (!email.includes("@") || excluded.has(email)) {
      continue;
    }
    const client = clientByEmail.get(email);
    if (client) {
      matchedIds.add(client.id);
    }
  }
  if (matchedIds.size !== 1) {
    return null;
  }
  const id = [...matchedIds][0];
  return clients.find((client) => client.id === id) ?? null;
}
