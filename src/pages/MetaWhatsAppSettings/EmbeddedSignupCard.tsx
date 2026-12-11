import { ExternalLink, KeyRound, Loader2 } from "lucide-react";
import { MetaConnectInfoCard } from "@/components/whatsapp/MetaConnectInfoCard";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { SignupModeChoice } from "./SignupModeChoice";
import type { MetaConfig } from "./types";
import type { useEmbeddedSignup } from "./useEmbeddedSignup";

type Props = {
  signup: ReturnType<typeof useEmbeddedSignup>;
  config: MetaConfig | undefined;
  hidden: boolean;
  embedded: boolean;
  setShowManual: (show: boolean) => void;
};

/** Meta Embedded Signup beside the how-it-works card. */
export function EmbeddedSignupCard({
  signup,
  config,
  hidden,
  embedded,
  setShowManual,
}: Props) {
  const { mode, setMode, pin, setPin, connecting } = signup;
  const launchSignup = signup.launch;
  const metaHidden = hidden;
  // lg: is a viewport breakpoint; inside a narrow host panel keep one column.
  return (
    <div
      className={
        metaHidden
          ? "hidden"
          : embedded
            ? "mb-6 grid gap-6"
            : "mb-6 grid gap-6 lg:grid-cols-[1.25fr_0.75fr]"
      }
    >
      <Card>
        <CardHeader>
          <CardTitle>חיבור מספר WhatsApp</CardTitle>
          <CardDescription>
            בחרו אם לחבר מספר חדש או מספר שכבר פעיל באפליקציית WhatsApp
            Business.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <SignupModeChoice mode={mode} setMode={setMode} />

          <Alert className="border-amber-500/40">
            <KeyRound className="h-4 w-4" />
            <AlertTitle>למספר בסטטוס Pending — השתמשו בחיבור הידני</AlertTitle>
            <AlertDescription className="text-sm">
              החיבור דרך Meta Embedded Signup לא משלים רישום Cloud API למספר
              שכבר נוסף ב־WhatsApp Manager. גללו ל־
              <strong>חיבור ידני עם Access Token</strong>, הזינו PIN בן 6 ספרות,
              סנכרנו, בחרו את המספר ולחצו חיבור.
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <Label htmlFor="meta-wa-pin">
              PIN לאימות דו־שלבי (6 ספרות)
              {mode === "coexistence" && (
                <span className="text-muted-foreground"> — אופציונלי</span>
              )}
            </Label>
            <Input
              id="meta-wa-pin"
              value={pin}
              onChange={(event) =>
                setPin(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              inputMode="numeric"
              dir="ltr"
              placeholder="123456"
              className="max-w-48"
            />
            <p className="text-xs text-muted-foreground">
              נדרש כאשר המספר נרשם ל־Cloud API. במסלול Coexistence Meta מדלגת על
              הרישום.
            </p>
          </div>

          <Button
            onClick={launchSignup}
            disabled={!config || connecting}
            size="lg"
            className="w-full bg-[#1877F2] hover:bg-[#166FE5]"
          >
            {connecting ? (
              <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            ) : (
              <ExternalLink className="ml-2 h-4 w-4" />
            )}
            {connecting ? "משלים חיבור..." : "המשך לחיבור מאובטח ב־Meta"}
          </Button>
          <p className="text-xs text-muted-foreground">
            אם Meta מדלגת על מסכי ה־WhatsApp או שהמספר נשאר Pending,{" "}
            <button
              type="button"
              className="underline"
              onClick={() => {
                setShowManual(true);
                document
                  .getElementById("meta-manual-connect")
                  ?.scrollIntoView({ behavior: "smooth" });
                window.setTimeout(
                  () => document.getElementById("meta-wa-manual-pin")?.focus(),
                  300,
                );
              }}
            >
              עברו לחיבור הידני עם PIN
            </button>
            .
          </p>
        </CardContent>
      </Card>

      <MetaConnectInfoCard />
    </div>
  );
}
