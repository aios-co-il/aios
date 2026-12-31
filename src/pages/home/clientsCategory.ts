import { Users, CheckSquare, Clock } from "lucide-react";
import type { HomeCategory } from "./homeTypes";

export const clientsCategory: HomeCategory = {
  id: "clients",
  label: "לקוחות",
  icon: Users,
  color: "from-teal-500/20 to-teal-600/10 border-teal-500/30",
  modules: [
    {
      key: "clients",
      label: "לקוחות",
      description: "ניהול לקוחות ופרטי קשר",
      route: "/clients",
      icon: Users,
      permission: "clients",
      color: "bg-teal-500/10 text-teal-600",
    },
    {
      key: "tasks",
      label: "משימות",
      description: "ניהול משימות ומעקב התקדמות",
      route: "/tasks",
      icon: CheckSquare,
      permission: "tasks",
      color: "bg-teal-500/10 text-teal-600",
    },
    {
      key: "time-tracking",
      label: "מעקב זמן",
      description: "מעקב שעות עבודה",
      route: "/time-tracking",
      icon: Clock,
      permission: "time_tracking",
      color: "bg-teal-500/10 text-teal-600",
    },
  ],
};
