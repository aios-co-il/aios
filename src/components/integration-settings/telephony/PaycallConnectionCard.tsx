import { Settings } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface PaycallConnectionCardProps {
  apiKey: string;
  onApiKeyChange: (value: string) => void;
  isConnected: boolean;
}

/** Paycall API key field and connection status. */
export function PaycallConnectionCard({
  apiKey,
  onApiKeyChange,
  isConnected,
}: PaycallConnectionCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5" />
          חיבור ל-Paycall
        </CardTitle>
        <CardDescription>הזן את מפתח ה-API שקיבלת מ-Paycall</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>API Key</Label>
          <Input
            type="password"
            value={apiKey}
            onChange={(e) => onApiKeyChange(e.target.value)}
            placeholder="הזן מפתח API..."
            dir="ltr"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">סטטוס:</span>
          <Badge variant={isConnected ? "default" : "secondary"}>
            {isConnected ? "✓ מחובר" : "לא מוגדר"}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
