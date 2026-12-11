import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PaycallConnectionCard } from "@/components/integration-settings/telephony/PaycallConnectionCard";
import { PhoneSettingsCard } from "@/components/integration-settings/telephony/PhoneSettingsCard";
import { TelephonyHeader } from "@/components/integration-settings/telephony/TelephonyHeader";
import { TelephonyInfoCard } from "@/components/integration-settings/telephony/TelephonyInfoCard";
import { useTelephonySettings } from "@/components/integration-settings/telephony/useTelephonySettings";

export default function TelephonySettings() {
  const page = useTelephonySettings();

  if (page.isLoading) {
    return (
      <div className="container mx-auto p-6 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6" dir="rtl">
      <TelephonyHeader />
      <div className="grid gap-6 md:grid-cols-2">
        <PaycallConnectionCard
          apiKey={page.form.apiKey}
          onApiKeyChange={page.setApiKey}
          isConnected={page.isConnected}
        />
        <PhoneSettingsCard
          personalPhone={page.form.personalPhone}
          onPersonalPhoneChange={page.setPersonalPhone}
          virtualNumber={page.form.virtualNumber}
          onVirtualNumberChange={page.setVirtualNumber}
          autoRecord={page.form.autoRecord}
          onAutoRecordChange={page.setAutoRecord}
        />
      </div>
      <div className="flex justify-start">
        <Button onClick={page.save} disabled={page.isSaving} size="lg">
          {page.isSaving ? (
            <Loader2 className="h-4 w-4 animate-spin ml-2" />
          ) : (
            <Save className="h-4 w-4 ml-2" />
          )}
          שמור הגדרות
        </Button>
      </div>
      <TelephonyInfoCard />
    </div>
  );
}
