import { BarChart3, Check, Copy, Globe } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import type { TrackingConfig } from "./types";

type TrackingConfigCardProps = {
  config: TrackingConfig;
  embedCode: string;
  copied: boolean;
  onCopy: () => void;
  onViewDashboard?: (clientId: TrackingConfig["client_id"]) => void;
};

/** One client's tracking code: status, id and the snippet to copy. */
export function TrackingConfigCard({
  config,
  embedCode,
  copied,
  onCopy,
  onViewDashboard,
}: TrackingConfigCardProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Globe className="h-5 w-5 text-muted-foreground" />
            <div>
              <CardTitle className="text-base">
                {config.clients?.name || "לקוח לא ידוע"}
              </CardTitle>
              {config.website_domain && (
                <CardDescription>{config.website_domain}</CardDescription>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onViewDashboard?.(config.client_id)}
            >
              <BarChart3 className="h-4 w-4 ml-1" />
              צפה בדשבורד
            </Button>
            <Badge variant={config.is_active ? "default" : "secondary"}>
              {config.is_active ? "פעיל" : "מושבת"}
            </Badge>
            <Badge variant="outline" className="font-mono">
              {config.tracking_id}
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <Label className="text-sm font-medium">קוד להטמעה</Label>
          <div className="relative">
            <pre
              className="bg-muted p-4 rounded-lg text-xs overflow-x-auto"
              dir="ltr"
            >
              {embedCode}
            </pre>
            <Button
              size="sm"
              variant="secondary"
              className="absolute top-2 left-2"
              onClick={onCopy}
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 ml-1" />
                  הועתק
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 ml-1" />
                  העתק
                </>
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            הדבק את הקוד הזה ב-head או לפני סגירת body באתר של הלקוח
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
