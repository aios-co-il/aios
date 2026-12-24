export type IdentityRow = {
  phone: string;
  display_name?: string | null;
  status?: string;
  surfaces?: Array<string> | null;
  dev_escalation_tier?: string | null;
  relationship_note?: string | null;
};

/** What an identity stored without surfaces may use. */
export const DEFAULT_IDENTITY_SURFACES = ["whatsapp_private", "whatsapp_group"];

/** Whether an identity lets its phone write privately: approved, on the private surface. */
export function isPrivateIdentity(
  identity: Pick<IdentityRow, "status" | "surfaces">,
): boolean {
  const surfaces = identity.surfaces ?? DEFAULT_IDENTITY_SURFACES;
  return (
    (identity.status ?? "approved") === "approved" &&
    surfaces.includes("whatsapp_private")
  );
}
