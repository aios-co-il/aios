import { useCurrentUser } from "@/hooks/useCurrentUser";
import { MFASettings } from "@/components/MFASettings";
import { MyClaudeCard } from "@/components/agents/tabs/org-claude/MyClaudeCard";
import { AddressGenderSettings } from "@/components/AddressGenderSettings";
import { PersonaSwitcher } from "@/components/carmen/personas/PersonaSwitcher";
import { CarmenCharacterEditor } from "@/components/carmen/personas/CarmenCharacterEditor";
import { PersonalApiKeyCard } from "@/components/carmen-command/PersonalApiKeyCard";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { CalendarIframeSettings } from "@/components/CalendarIframeSettings";
import { CalendarSharingSettings } from "@/components/CalendarSharingSettings";
import { ProfilePersonCard } from "@/components/MyProfile/ProfilePersonCard";
import { useMyProfile } from "@/components/MyProfile/useMyProfile";

/** The personal area: account settings, Carmen persona and the user's work profile. */
export default function MyProfile() {
  const { userId } = useCurrentUser();
  const { data: profile, isLoading } = useMyProfile(userId);

  if (isLoading) {
    return <div className="flex justify-center p-8">טוען...</div>;
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <h2 className="text-3xl font-bold">אזור אישי</h2>
      </div>
      <ChangePasswordForm />
      <MFASettings />
      <PersonalApiKeyCard />
      <MyClaudeCard userId={userId} />
      <AddressGenderSettings />
      <PersonaSwitcher characterEditor={<CarmenCharacterEditor />} />
      <CalendarIframeSettings />
      <CalendarSharingSettings />
      <ProfilePersonCard userId={userId} profile={profile} />
    </div>
  );
}
