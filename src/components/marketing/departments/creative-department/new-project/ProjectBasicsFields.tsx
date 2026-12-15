import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CreativeProjectType } from "@/components/marketing/departments/creative/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VisualStyleSelect } from "@/components/marketing/departments/creative/VisualStyleSelect";
import type { NewCreativeProjectForm } from "./useNewCreativeProject";

/** Name, project type, format and visual style of the new project. */
export function ProjectBasicsFields({
  form,
}: {
  form: NewCreativeProjectForm;
}) {
  return (
    <>
      <div>
        <Label>שם הפרויקט</Label>
        <Input
          className="mt-1"
          value={form.title}
          onChange={(event) => form.setTitle(event.target.value)}
          placeholder="לדוגמה: מודעת השקה לפייסבוק"
        />
      </div>
      <div>
        <Label>סוג פרויקט</Label>
        <Select
          value={form.projectType}
          onValueChange={(value: CreativeProjectType) =>
            form.setProjectType(value)
          }
        >
          <SelectTrigger className="mt-1">
            <SelectValue placeholder="בחר סוג פרויקט" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="static">מודעה / גרפיקה סטטית</SelectItem>
            <SelectItem value="video">וידאו / storyboard</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label>פורמט</Label>
        <Select value={form.format} onValueChange={form.setFormat}>
          <SelectTrigger className="mt-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="9:16">סטורי / רילס 9:16</SelectItem>
            <SelectItem value="1:1">פוסט מרובע 1:1</SelectItem>
            <SelectItem value="4:5">פיד 4:5</SelectItem>
            <SelectItem value="16:9">וידאו רחב 16:9</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <VisualStyleSelect
        value={form.visualStyle}
        onChange={form.setVisualStyle}
      />
    </>
  );
}
