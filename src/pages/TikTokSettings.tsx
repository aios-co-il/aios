import { AlertCircle, Loader2, Music2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { TikTokAccountCard } from "@/components/integration-settings/tiktok/TikTokAccountCard";
import { TikTokConnectCard } from "@/components/integration-settings/tiktok/TikTokConnectCard";
import { useTikTokIntegration } from "@/components/integration-settings/tiktok/useTikTokIntegration";

/** TikTok organic account connection. */
export default function TikTokSettings() {
  const tiktok = useTikTokIntegration();
  return (
    <div className="h-full overflow-y-auto" dir="rtl">
      <div className="container mx-auto p-6 max-w-3xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-gradient-to-br from-fuchsia-500 to-cyan-400 text-white">
            <Music2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-3xl font-bold">TikTok</h1>
            <p className="text-muted-foreground mt-1">
              חיבור חשבון TikTok לדוחות ביצועי תוכן אורגני (סרטונים, צפיות,
              מעורבות)
            </p>
          </div>
        </div>
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            חיבור ישיר ל-TikTok (דורש TIKTOK_ACCESS_TOKEN). כרגע נתמך מידע
            אורגני בלבד (פרופיל וסרטונים). נתוני TikTok Ads (קמפיינים בתשלום)
            ידרשו אינטגרציה נפרדת.
          </AlertDescription>
        </Alert>
        {tiktok.isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : tiktok.isConnected ? (
          <TikTokAccountCard tiktok={tiktok} />
        ) : (
          <TikTokConnectCard tiktok={tiktok} />
        )}
      </div>
    </div>
  );
}
