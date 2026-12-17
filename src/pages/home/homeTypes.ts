import type { LucideIcon } from "lucide-react";

export type HomeModuleItem = {
  key: string;
  label: string;
  description: string;
  route: string;
  icon: LucideIcon;
  permission?: string;
  color: string;
};

export type HomeCategory = {
  id: string;
  label: string;
  icon: LucideIcon;
  color: string;
  modules: Array<HomeModuleItem>;
};
