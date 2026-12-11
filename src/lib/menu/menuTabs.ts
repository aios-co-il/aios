import { ADMIN_TAB } from "./adminTab";
import { DAILY_TAB } from "./dailyTab";
import { MARKETING_TAB } from "./marketingTab";
import type { MenuTab } from "./menuTypes";
import { SALES_TAB } from "./salesTab";

/** The sidebar tabs in display order. */
export const MENU_TABS: Array<MenuTab> = [
  DAILY_TAB,
  SALES_TAB,
  MARKETING_TAB,
  ADMIN_TAB,
];
