import { adminCategory } from "./adminCategory";
import { clientsCategory } from "./clientsCategory";
import { marketingCategory } from "./marketingCategory";
import { salesCategory } from "./salesCategory";
import type { HomeCategory } from "./homeTypes";

export const HOME_CATEGORIES: Array<HomeCategory> = [
  salesCategory,
  clientsCategory,
  marketingCategory,
  adminCategory,
];
