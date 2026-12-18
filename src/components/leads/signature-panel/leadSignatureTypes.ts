export interface LeadContact {
  id: string;
  contact_name?: string | null;
  company_name?: string | null;
  email?: string | null;
  phone?: string | null;
}

export interface SigningLink {
  name: string;
  email: string;
  url: string;
}

export const statusLabels: Record<string, { label: string; color: string }> = {
  pending: { label: "ממתין לחתימה", color: "bg-yellow-100 text-yellow-800" },
  partially_signed: { label: "חתום חלקית", color: "bg-blue-100 text-blue-800" },
  completed: { label: "הושלם", color: "bg-green-100 text-green-800" },
  draft: { label: "טיוטה", color: "bg-muted text-muted-foreground" },
};
