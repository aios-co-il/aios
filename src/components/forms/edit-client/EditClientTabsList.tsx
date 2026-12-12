import { Calendar as CalendarIcon, Paperclip, Plug } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";

/** The six tab buttons, with the files count. */
export function EditClientTabsList({ filesCount }: { filesCount: number }) {
  return (
    <TabsList className="grid w-full grid-cols-2 sm:grid-cols-6">
      <TabsTrigger value="details">פרטי לקוח</TabsTrigger>
      <TabsTrigger value="connections" className="flex items-center gap-1">
        <Plug className="h-3 w-3" />
        חיבורים
      </TabsTrigger>
      <TabsTrigger value="files" className="flex items-center gap-1">
        <Paperclip className="h-3 w-3" />
        קבצים
        {filesCount > 0 && (
          <Badge variant="secondary" className="mr-1 h-5 px-1.5 text-xs">
            {filesCount}
          </Badge>
        )}
      </TabsTrigger>
      <TabsTrigger value="meeting" className="flex items-center gap-1">
        <CalendarIcon className="h-3 w-3" />
        פגישה
      </TabsTrigger>
      <TabsTrigger value="updates">עדכונים</TabsTrigger>
      <TabsTrigger value="auto-send" className="min-w-0">
        <span className="truncate">שליחה אוטומטית ללקוח</span>
      </TabsTrigger>
    </TabsList>
  );
}
