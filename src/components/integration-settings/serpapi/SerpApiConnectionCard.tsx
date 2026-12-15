import { useState } from "react";
import { Key, RefreshCw } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SerpApiAccountDetails } from "./SerpApiAccountDetails";
import { SerpApiConnectForm } from "./SerpApiConnectForm";
import { useSerpApiConnection } from "./useSerpApiConnection";

/** The API connection card: checking, connected, or the connect form. */
export function SerpApiConnectionCard() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const connection = useSerpApiConnection(() => {
    setEmail("");
    setPassword("");
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Key className="h-5 w-5" />
          חיבור API
        </CardTitle>
        <CardDescription>
          חבר את חשבון DataForSEO שלך כדי לאפשר מעקב דירוגים
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {connection.statusLoading ? (
          <div className="flex items-center gap-2 text-muted-foreground">
            <RefreshCw className="h-4 w-4 animate-spin" />
            בודק חיבור...
          </div>
        ) : connection.status?.connected ? (
          <SerpApiAccountDetails connection={connection} />
        ) : (
          <SerpApiConnectForm
            connection={connection}
            email={email}
            password={password}
            onEmail={setEmail}
            onPassword={setPassword}
          />
        )}
      </CardContent>
    </Card>
  );
}
