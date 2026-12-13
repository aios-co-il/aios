import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface ProfileFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

/** One free-text trait of the agent. */
function ProfileField({
  label,
  value,
  onChange,
  placeholder,
}: ProfileFieldProps) {
  return (
    <div className="space-y-2">
      <Label className="text-right block">{label}</Label>
      <Textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="text-right"
        rows={3}
      />
    </div>
  );
}

interface AgentProfileFieldsProps {
  personality: string;
  soul: string;
  talent: string;
  setPersonality: (value: string) => void;
  setSoul: (value: string) => void;
  setTalent: (value: string) => void;
}

/** The agent's personality, soul and talent. */
export function AgentProfileFields(props: AgentProfileFieldsProps) {
  return (
    <>
      <ProfileField
        label="אופי"
        value={props.personality}
        onChange={props.setPersonality}
        placeholder="תאר את האופי של הסוכן... למשל: ידידותי, מקצועי, סבלני, ישיר"
      />
      <ProfileField
        label="נשמה"
        value={props.soul}
        onChange={props.setSoul}
        placeholder="מה מניע את הסוכן? מה הערכים שלו? למשל: עזרה ללקוחות, מקסום מכירות..."
      />
      <ProfileField
        label="טלנט"
        value={props.talent}
        onChange={props.setTalent}
        placeholder="מה הסוכן טוב בו? למשל: משא ומתן, כתיבת תוכן שיווקי, ניתוח נתונים..."
      />
    </>
  );
}
