import { useQuery } from "@tanstack/react-query";
import { Mail } from "lucide-react";
import {
  fetchMicrosoftStatus,
  MICROSOFT_STATUS_QUERY_KEY,
} from "@/lib/microsoftConnection";

/** The Microsoft 365 card on the Integrations page, with the user's connection state. */
export function useMicrosoftIntegrationCard() {
  const { data } = useQuery({
    queryKey: MICROSOFT_STATUS_QUERY_KEY,
    queryFn: fetchMicrosoftStatus,
  });
  return {
    icon: <Mail className="h-6 w-6" />,
    title: "Microsoft 365",
    description: "חיבור חשבון Microsoft עסקי או Outlook פרטי",
    features: ["חשבון עסקי (Microsoft 365)", "חשבון פרטי (Outlook.com)"],
    isConnected: !!data?.connected,
    route: "microsoft-settings",
    gradient: "bg-gradient-to-r from-sky-500 to-blue-700",
  };
}
