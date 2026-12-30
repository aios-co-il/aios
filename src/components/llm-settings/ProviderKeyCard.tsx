import { CheckCircle2, ExternalLink, Key } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PROVIDERS } from "./providers";

type ProviderKeyCardProps = {
  provider: (typeof PROVIDERS)[number];
  /** The end of the saved key, or null when the org has none. */
  last4: string | null;
  /** A new key being typed; empty keeps the saved one. */
  value: string;
  onChange: (value: string) => void;
};

/** One AI provider's API key on the org's keys screen. */
export function ProviderKeyCard({
  provider,
  last4,
  value,
  onChange,
}: ProviderKeyCardProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <div
              className={`p-2 rounded-lg bg-gradient-to-br ${provider.color}`}
            >
              <Key className="h-4 w-4 text-white" />
            </div>
            <CardTitle className="text-lg">{provider.name}</CardTitle>
            {last4 ? (
              <Badge
                variant="default"
                className="bg-green-500/10 text-green-700 dark:text-green-400"
              >
                <CheckCircle2 className="h-3 w-3 ml-1" />
                מחובר
              </Badge>
            ) : (
              <Badge variant="secondary">לא מוגדר</Badge>
            )}
          </div>
          <a
            href={provider.helpUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-primary hover:underline inline-flex items-center gap-1"
          >
            {provider.help} <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <Label htmlFor={provider.key}>מפתח API</Label>
          <Input
            id={provider.key}
            type="password"
            // Browsers ignore "off" on this input type and still autofill it.
            autoComplete="new-password"
            data-1p-ignore
            data-lpignore="true"
            dir="ltr"
            placeholder={
              last4
                ? `מחובר • מסתיים ב-${last4} (השאר ריק כדי לא לשנות)`
                : provider.placeholder
            }
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
      </CardContent>
    </Card>
  );
}
