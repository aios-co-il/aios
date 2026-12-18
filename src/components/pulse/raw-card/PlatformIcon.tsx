import { Facebook } from "lucide-react";
import type { PulseCampaignGoalRow } from "@/lib/pulseCampaignGoals";

/** Meta or Google Ads logo for a campaign row. */
export function PlatformIcon({
  platform,
}: {
  platform: PulseCampaignGoalRow["platform"];
}) {
  if (platform === "meta") {
    return (
      <Facebook className="h-3.5 w-3.5 text-blue-600 shrink-0" aria-hidden />
    );
  }
  return (
    <svg
      className="h-3.5 w-3.5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <path
        d="M3.654 14.916l6.26-10.857c.68-1.18 2.184-1.59 3.361-.916l.004.003c1.178.68 1.586 2.184.909 3.361l-6.26 10.857c-.68 1.18-2.184 1.59-3.361.916l-.004-.003c-1.178-.68-1.586-2.184-.909-3.361z"
        fill="#FBBC04"
      />
      <path
        d="M14.088 14.916l6.26-10.857c.68-1.18.27-2.684-.909-3.361l-.004-.003c-1.177-.674-2.681-.264-3.361.916l-6.26 10.857c-.68 1.18-.27 2.684.909 3.361l.004.003c1.177.674 2.681.264 3.361-.916z"
        fill="#4285F4"
      />
      <circle cx="6" cy="18" r="3.5" fill="#34A853" />
    </svg>
  );
}
