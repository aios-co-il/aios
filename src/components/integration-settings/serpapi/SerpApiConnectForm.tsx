import { Check, Lock, Mail, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SerpApiConnection } from "./useSerpApiConnection";

interface SerpApiConnectFormProps {
  connection: SerpApiConnection;
  email: string;
  password: string;
  onEmail: (value: string) => void;
  onPassword: (value: string) => void;
}

/** The not-connected state: email and API password, then connect. */
export function SerpApiConnectForm(props: SerpApiConnectFormProps) {
  const { email, password, connection } = props;
  const { connect } = connection;
  const missing = !email.trim() || !password.trim();

  function handleConnect() {
    if (missing) {
      toast.error("יש להזין אימייל וסיסמה");
      return;
    }
    connect.mutate({ email, password });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Badge variant="secondary">
          <X className="h-3 w-3 mr-1" />
          לא מחובר
        </Badge>
      </div>
      <div className="space-y-2">
        <Label htmlFor="email" className="flex items-center gap-2">
          <Mail className="h-4 w-4" />
          אימייל DataForSEO
        </Label>
        <Input
          id="email"
          type="email"
          placeholder="your@email.com"
          value={email}
          onChange={(e) => props.onEmail(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password" className="flex items-center gap-2">
          <Lock className="h-4 w-4" />
          סיסמת API
        </Label>
        <Input
          id="password"
          type="password"
          placeholder="הזן את סיסמת ה-API שלך"
          value={password}
          onChange={(e) => props.onPassword(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          הסיסמה נמצאת ב-DataForSEO Dashboard → API Access
        </p>
      </div>
      <Button
        onClick={handleConnect}
        disabled={connect.isPending || missing}
        className="w-full"
      >
        {connect.isPending ? (
          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
        ) : (
          <Check className="h-4 w-4 mr-2" />
        )}
        חבר
      </Button>
    </div>
  );
}
