import { Loader2, Music2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { TikTokIntegration } from "./useTikTokIntegration";

/** The not-connected state with the connect button. */
export function TikTokConnectCard({ tiktok }: { tiktok: TikTokIntegration }) {
  const { connect } = tiktok;
  return (
    <Card>
      <CardHeader>
        <CardTitle>חיבור חשבון TikTok</CardTitle>
        <CardDescription>
          לחץ על הכפתור כדי לחבר את חשבון ה-TikTok שלך. אנו נמשוך את פרטי החשבון
          מהקונקטור.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          onClick={() => {
            tiktok.setBusy("connect");
            connect.mutate();
          }}
          disabled={connect.isPending}
          className="bg-gradient-to-r from-fuchsia-500 to-cyan-400 text-white"
        >
          {connect.isPending ? (
            <Loader2 className="h-4 w-4 ml-2 animate-spin" />
          ) : (
            <Music2 className="h-4 w-4 ml-2" />
          )}
          חבר חשבון TikTok
        </Button>
      </CardContent>
    </Card>
  );
}
