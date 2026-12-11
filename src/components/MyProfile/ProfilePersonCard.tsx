import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AssignmentsSection } from "./AssignmentsSection";
import { ProfileAgencyBadges } from "./ProfileAgencyBadges";
import { ProfileContact } from "./ProfileContact";
import { SalesLeadsSection } from "./SalesLeadsSection";
import { useCampaignerProfile } from "./useCampaignerProfile";
import type { useMyProfile } from "./useMyProfile";
import { useSalesPersonProfile } from "./useSalesPersonProfile";

type Profile = NonNullable<ReturnType<typeof useMyProfile>["data"]>;

/** The user's work identity: contact details, agencies, notes, and clients or leads. */
export function ProfilePersonCard({
  userId,
  profile,
}: {
  userId: string | null | undefined;
  profile: Profile | null | undefined;
}) {
  const [isListOpen, setIsListOpen] = useState(false);
  const campaigner = useCampaignerProfile(userId, profile?.campaigner_id);
  const sales = useSalesPersonProfile(profile?.sales_person_id);
  const isSalesPerson = !!profile?.sales_person_id;
  const isCampaigner = !!profile?.campaigner_id;
  const person = isSalesPerson ? sales.salesPerson : profile?.campaigners;

  /** One toggle opens the client list or the lead list. */
  function toggleList() {
    setIsListOpen(!isListOpen);
  }

  return (
    <Card className="shadow-card">
      <CardHeader className="border-b bg-muted/30">
        <div className="flex items-center justify-between">
          <CardTitle className="text-2xl">
            {person?.full_name || profile?.full_name || profile?.email || ""}
          </CardTitle>
          {person?.active !== undefined && (
            <Badge variant={person?.active ? "default" : "secondary"}>
              {person?.active ? "פעיל" : "לא פעיל"}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-6 space-y-6">
        <ProfileContact
          email={profile?.email}
          phone={person?.phone}
          folderLink={person?.folder_link}
        />
        {isCampaigner && <ProfileAgencyBadges agencies={campaigner.agencies} />}
        {isSalesPerson && <ProfileAgencyBadges agencies={sales.agencies} />}
        {person?.notes && (
          <div className="space-y-3">
            <h3 className="font-semibold text-lg">הערות</h3>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
              {person?.notes}
            </p>
          </div>
        )}
        {isCampaigner && (
          <AssignmentsSection
            assignments={campaigner.assignments}
            isOpen={isListOpen}
            onToggle={toggleList}
          />
        )}
        {isSalesPerson && (
          <SalesLeadsSection
            leads={sales.leads}
            isOpen={isListOpen}
            onToggle={toggleList}
          />
        )}
      </CardContent>
    </Card>
  );
}
