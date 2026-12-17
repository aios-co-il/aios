import {
  Users,
  MessageSquare,
  UserCog,
  Map,
  BookOpen,
  FileText,
  Folder,
  type LucideIcon,
} from "lucide-react";

export const CATEGORY_META: Record<
  string,
  { icon: LucideIcon; label: string }
> = {
  clients: { icon: Users, label: "לקוחות" },
  conversations: { icon: MessageSquare, label: "שיחות" },
  team: { icon: UserCog, label: "צוות" },
  system_map: { icon: Map, label: "מפת מערכת" },
  episodes: { icon: BookOpen, label: "אפיזודים" },
  conversation: { icon: MessageSquare, label: "שיחה" },
  instruction: { icon: FileText, label: "הנחיה" },
  fact: { icon: FileText, label: "עובדה" },
  task: { icon: FileText, label: "משימה" },
  preference: { icon: FileText, label: "העדפה" },
  other: { icon: Folder, label: "אחר" },
};
