/**
 * Quiet agencies of Carmen's manager round: findings about their clients are
 * recorded and shown, and never sent (Felix's DMM agency in the agency pilot,
 * 2026-12-11). pulse_alert_rules.manager.quiet_agency_ids is the owner's list;
 * manager.agency_since is stamped by the database
 * (carmen_manager_settings_quiet_agencies) when an agency leaves the list, so
 * nothing that happened while it was quiet is sent afterwards. Imported by
 * Vite and Deno, so it has no runtime imports.
 */

export type AgencyQuiet = {
  /** Agencies whose findings are never sent. */
  quiet_agency_ids: Array<string>;
  /** Database stamp per agency: when it last stopped being quiet. */
  agency_since: Record<string, string>;
};

/** The quiet list and stamps from a stored manager block (any shape). */
export function parseAgencyQuiet(
  manager: Record<string, unknown>,
): AgencyQuiet {
  const ids = Array.isArray(manager.quiet_agency_ids)
    ? manager.quiet_agency_ids.filter(
        (id): id is string => typeof id === "string" && id.length > 0,
      )
    : [];
  const since: Record<string, string> = {};
  const raw = manager.agency_since;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    for (const [agencyId, stamp] of Object.entries(raw)) {
      if (typeof stamp === "string" && !Number.isNaN(Date.parse(stamp))) {
        since[agencyId] = stamp;
      }
    }
  }
  return { quiet_agency_ids: [...new Set(ids)], agency_since: since };
}

/**
 * True when a finding about this agency may be sent: the agency is not quiet,
 * and the event is not older than the moment it stopped being quiet.
 */
export function agencyAllowsSend(
  quiet: AgencyQuiet,
  agencyId: string | null,
  sourceEventAt: string,
): boolean {
  if (!agencyId) {
    return true;
  }
  if (quiet.quiet_agency_ids.includes(agencyId)) {
    return false;
  }
  const since = quiet.agency_since[agencyId];
  return !since || Date.parse(sourceEventAt) >= Date.parse(since);
}
