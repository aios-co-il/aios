export interface NumberRow {
  id: string;
  phone_last9: string;
  display_number: string;
  label: string | null;
  client_id: string | null;
  category: "organic" | "paid" | "general";
  is_ignored: boolean;
}

export interface ClientOption {
  id: string;
  name: string;
}
