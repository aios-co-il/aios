import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  AgencyOption,
  CampaignerOption,
  ClientOption,
  MeetingTargetType,
} from "./joinTypes";
import type { JoinForm } from "./useJoinForm";

const PLACEHOLDER: Record<Exclude<MeetingTargetType, "auto">, string> = {
  client: "בחר לקוח...",
  campaigner: "בחר איש צוות...",
  agency: "בחר סוכנות...",
};

/** Who the summary is for (client, staff member, agency or automatic), and which one. */
export function MeetingTargetPicker({
  form,
  clients,
  campaigners,
  agencies,
}: {
  form: JoinForm;
  clients: Array<ClientOption>;
  campaigners: Array<CampaignerOption>;
  agencies: Array<AgencyOption>;
}) {
  const { targetType, targetId } = form;
  return (
    <>
      <Select value={targetType} onValueChange={form.pickTargetType}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="client">פגישת לקוח</SelectItem>
          <SelectItem value="campaigner">
            פגישה פנימית — איש צוות / קמפיינר
          </SelectItem>
          <SelectItem value="agency">פגישה כללית של הסוכנות</SelectItem>
          <SelectItem value="auto">
            זיהוי אוטומטי (לקוח / פנימי / סוכנות)
          </SelectItem>
        </SelectContent>
      </Select>

      {targetType !== "auto" && (
        <Select
          value={targetId || "none"}
          onValueChange={(value) =>
            form.setTargetId(value === "none" ? "" : value)
          }
        >
          <SelectTrigger>
            <SelectValue placeholder={PLACEHOLDER[targetType]} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">בחר...</SelectItem>
            {targetType === "client" &&
              clients.map((client) => (
                <SelectItem key={client.id} value={client.id}>
                  {client.name}
                </SelectItem>
              ))}
            {targetType === "campaigner" &&
              campaigners.map((campaigner) => (
                <SelectItem key={campaigner.id} value={campaigner.id}>
                  {campaigner.full_name}
                </SelectItem>
              ))}
            {targetType === "agency" &&
              agencies.map((agency) => (
                <SelectItem key={agency.id} value={agency.id}>
                  {agency.name}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      )}
    </>
  );
}
