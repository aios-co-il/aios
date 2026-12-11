/** Who "שלי בלבד" actually means: the staff row the user is linked to. */
export type MineTaskAssignee =
  | { kind: "assigned"; campaignerId?: string; salesPersonId?: string }
  | { kind: "created_by"; userId: string }
  | { kind: "none" };

/** Resolve "mine" to the user's staff row, else to tasks they created. */
export function resolveMineTaskAssignee(input: {
  campaignerId?: string | null;
  salesPersonId?: string | null;
  userId?: string | null;
}): MineTaskAssignee {
  const campaignerId = input.campaignerId || undefined;
  const salesPersonId = input.salesPersonId || undefined;
  if (campaignerId || salesPersonId) {
    return { kind: "assigned", campaignerId, salesPersonId };
  }
  if (input.userId) {
    return { kind: "created_by", userId: input.userId };
  }
  return { kind: "none" };
}

export type MineTaskIdentity = MineTaskAssignee & {
  campaignerIds: Array<string>;
  userId: string;
};

/** PostgREST `.or()` filter for "שלי בלבד" assignment rows. */
export function buildMineAssignmentOrFilter(
  identity: MineTaskIdentity,
): string | null {
  const parts: Array<string> = [];
  for (const id of identity.campaignerIds) {
    parts.push(`campaigner_id.eq.${id}`);
  }
  if (identity.kind === "assigned" && identity.salesPersonId) {
    parts.push(`sales_person_id.eq.${identity.salesPersonId}`);
  }
  if (parts.length === 0) {
    return null;
  }
  return parts.join(",");
}

/** PostgREST `.or()` for mine / mine+assigned-by-me queues. */
export function buildMineQueueOrFilter(
  identity: MineTaskIdentity,
  mode: "mine" | "mine_assigned",
): string | null {
  const parts: Array<string> = [];
  const assignment = buildMineAssignmentOrFilter(identity);
  if (assignment) {
    parts.push(assignment);
  }
  if (mode === "mine_assigned" || identity.kind === "created_by") {
    parts.push(`created_by.eq.${identity.userId}`);
  }
  if (parts.length === 0) {
    return null;
  }
  return parts.join(",");
}
