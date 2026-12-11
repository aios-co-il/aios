import {
  CheckCircle2,
  Heart,
  Loader2,
  RefreshCw,
  Unplug,
  Users,
  Video,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { TikTokStat } from "./TikTokStat";
import type { TikTokIntegration } from "./useTikTokIntegration";

/** Avatar, name, verification and open_id. */
function AccountHeader({ tiktok }: { tiktok: TikTokIntegration }) {
  const { account } = tiktok;
  return (
    <CardHeader>
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Avatar className="h-14 w-14">
            {account.avatar_url && (
              <AvatarImage
                src={account.avatar_url}
                alt={account.display_name}
              />
            )}
            <AvatarFallback>
              {(account.display_name || "TT").slice(0, 2)}
            </AvatarFallback>
          </Avatar>
          <div>
            <CardTitle className="flex items-center gap-2">
              {account.display_name || "TikTok Account"}
              {account.is_verified && <Badge variant="secondary">מאומת</Badge>}
            </CardTitle>
            <CardDescription className="mt-1">
              open_id: <code className="text-xs">{account.open_id}</code>
            </CardDescription>
          </div>
        </div>
        <Badge className="bg-green-500/90 hover:bg-green-500">
          <CheckCircle2 className="h-3 w-3 ml-1" /> מחובר
        </Badge>
      </div>
    </CardHeader>
  );
}

/** The connected account: header, numbers, bio and actions. */
export function TikTokAccountCard({ tiktok }: { tiktok: TikTokIntegration }) {
  const { account, connect, disconnect } = tiktok;
  return (
    <Card>
      <AccountHeader tiktok={tiktok} />
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <TikTokStat
            icon={<Users className="h-4 w-4" />}
            label="עוקבים"
            value={account.follower_count}
          />
          <TikTokStat
            icon={<Users className="h-4 w-4" />}
            label="עוקב אחרי"
            value={account.following_count}
          />
          <TikTokStat
            icon={<Heart className="h-4 w-4" />}
            label="לייקים"
            value={account.likes_count}
          />
          <TikTokStat
            icon={<Video className="h-4 w-4" />}
            label="סרטונים"
            value={account.video_count}
          />
        </div>
        {account.bio && (
          <p className="text-sm text-muted-foreground border-r-2 border-muted pr-3">
            {account.bio}
          </p>
        )}
        <div className="flex flex-wrap gap-2 pt-2">
          <Button
            variant="outline"
            disabled={connect.isPending || tiktok.busy === "refresh"}
            onClick={() => {
              tiktok.setBusy("refresh");
              connect.mutate();
            }}
          >
            {connect.isPending ? (
              <Loader2 className="h-4 w-4 ml-2 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 ml-2" />
            )}
            רענן נתוני חשבון
          </Button>
          <Button
            variant="destructive"
            disabled={disconnect.isPending}
            onClick={() => {
              tiktok.setBusy("disconnect");
              disconnect.mutate();
            }}
          >
            {disconnect.isPending ? (
              <Loader2 className="h-4 w-4 ml-2 animate-spin" />
            ) : (
              <Unplug className="h-4 w-4 ml-2" />
            )}
            נתק חשבון
          </Button>
          {account.profile_url && (
            <Button variant="ghost" asChild>
              <a href={account.profile_url} target="_blank" rel="noreferrer">
                פתח פרופיל ב-TikTok
              </a>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
