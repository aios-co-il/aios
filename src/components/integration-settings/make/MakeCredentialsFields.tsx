import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { REGIONS } from "./makeTypes";
import type { MakeIntegrationState } from "./useMakeIntegration";

/** API token, team id and region inputs. */
export function MakeCredentialsFields({
  state,
}: {
  state: MakeIntegrationState;
}) {
  const { apiToken, teamId, region } = state.credentials;
  const [showToken, setShowToken] = useState(false);

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="api-token">API Token</Label>
        <div className="relative">
          <Input
            id="api-token"
            type={showToken ? "text" : "password"}
            value={apiToken}
            onChange={(e) => state.setApiToken(e.target.value)}
            placeholder={
              state.hasSavedToken
                ? "טוקן שמור (מוסתר). להחלפה, הזן טוקן חדש"
                : "הזן את ה-API Token שלך"
            }
            className="pl-10"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute left-1 top-1/2 -translate-y-1/2 h-7 w-7"
            onClick={() => setShowToken(!showToken)}
          >
            {showToken ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          ניתן ליצור API Token ב-Profile {">"} API
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="team-id">Team ID</Label>
        <Input
          id="team-id"
          type="text"
          value={teamId}
          onChange={(e) => state.setTeamId(e.target.value)}
          placeholder="הזן את ה-Team ID שלך"
        />
        <p className="text-xs text-muted-foreground">
          ניתן למצוא את ה-Team ID ב-URL של Make.com (למשל: make.com/team/123456)
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="region">Region</Label>
        <Select value={region} onValueChange={state.setRegion}>
          <SelectTrigger id="region">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {REGIONS.map((r) => (
              <SelectItem key={r.value} value={r.value}>
                {r.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          בחר את ה-Region שבו נמצא חשבון Make שלך
        </p>
      </div>
    </>
  );
}
