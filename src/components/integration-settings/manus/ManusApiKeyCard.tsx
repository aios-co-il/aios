import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ManusIntegration } from "./useManusIntegration";

/** Enter or replace the Manus API key. */
export function ManusApiKeyCard({ manus }: { manus: ManusIntegration }) {
  const [apiKey, setApiKey] = useState("");
  const { isConnected, save } = manus;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{isConnected ? "עדכון מפתח API" : "חיבור Manus"}</CardTitle>
        <CardDescription>
          ניתן להשיג את מפתח ה-API מ-
          <a
            href="https://manus.im/app?show_settings=integrations&app_name=api"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline mr-1"
          >
            הגדרות Manus
          </a>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>מפתח API</Label>
          <Input
            type="password"
            placeholder="הכנס את מפתח ה-API של Manus"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
          />
        </div>
        <Button
          onClick={() =>
            save.mutate(apiKey, { onSuccess: () => setApiKey("") })
          }
          disabled={!apiKey.trim() || save.isPending}
        >
          {save.isPending && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
          {isConnected ? "עדכן מפתח" : "חבר את Manus"}
        </Button>
      </CardContent>
    </Card>
  );
}
