export interface ClientOption {
  id: string;
  name: string;
}

export interface CampaignerOption {
  id: string;
  full_name: string;
}

export interface AgencyOption {
  id: string;
  name: string;
  is_default?: boolean | null;
}

export type MeetingTargetType = "auto" | "client" | "campaigner" | "agency";

export interface JoinMeetingBotDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tenantId?: string | null;
  clients: Array<ClientOption>;
  campaigners: Array<CampaignerOption>;
  agencies: Array<AgencyOption>;
  defaultClientId?: string;
}

/** The org's default agency, else its first, else none (""). */
export function defaultAgencyId(agencies: Array<AgencyOption>): string {
  return (
    agencies.find((agency) => agency.is_default)?.id || agencies[0]?.id || ""
  );
}
