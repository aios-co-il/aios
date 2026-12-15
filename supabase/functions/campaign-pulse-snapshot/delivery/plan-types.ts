/** Who a scoped pulse goes to, and what the planning reads about them. */

export type PulseDeliveryRole = "campaigner" | "team_manager";

export type PulseDeliveryPlan = {
  key: string;
  role: PulseDeliveryRole;
  name: string;
  phone: string;
  clientIds: Array<string>;
};

export type PulseCampaignerMissingPhone = {
  campaignerId: string;
  name: string;
  clientCount: number;
};

export type SnapshotLike = { client_id: string; agency_id?: string | null };

export type CampaignerLike = {
  id: string;
  full_name: string | null;
  phone: string | null;
};

export type ClientTeamLink = { campaigner_id: string; client_id: string };

export type TeamManagerLike = {
  user_id: string;
  full_name: string | null;
  phone: string | null;
  agency_ids: Array<string>;
};
