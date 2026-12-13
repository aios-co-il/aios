import {
  CreditCard,
  Eye,
  Monitor,
  MousePointer,
  ShoppingCart,
  Smartphone,
  Tablet,
  TrendingUp,
} from "lucide-react";

/** Seconds as m:ss. */
export function formatDuration(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/** Icon for a device type. */
export function deviceIcon(device: string) {
  switch (device) {
    case "mobile":
      return <Smartphone className="h-4 w-4" />;
    case "tablet":
      return <Tablet className="h-4 w-4" />;
    default:
      return <Monitor className="h-4 w-4" />;
  }
}

/** Hebrew name of a device type, or the type itself. */
export function deviceLabel(device: string) {
  return device === "desktop"
    ? "מחשב"
    : device === "mobile"
      ? "נייד"
      : device === "tablet"
        ? "טאבלט"
        : device;
}

/** Icon for a tracked event. */
export function eventIcon(eventName: string) {
  switch (eventName) {
    case "add_to_cart":
      return <ShoppingCart className="h-4 w-4 text-primary" />;
    case "remove_from_cart":
      return <ShoppingCart className="h-4 w-4 text-destructive" />;
    case "purchase":
      return <CreditCard className="h-4 w-4 text-primary" />;
    case "begin_checkout":
      return <ShoppingCart className="h-4 w-4 text-muted-foreground" />;
    case "view_product":
      return <Eye className="h-4 w-4 text-secondary-foreground" />;
    case "form_submit":
      return <TrendingUp className="h-4 w-4 text-accent-foreground" />;
    default:
      return <MousePointer className="h-4 w-4 text-muted-foreground" />;
  }
}

const EVENT_NAMES: Record<string, string> = {
  add_to_cart: "הוספה לעגלה",
  remove_from_cart: "הסרה מעגלה",
  purchase: "רכישה",
  begin_checkout: "התחלת צ'קאאוט",
  view_product: "צפייה במוצר",
  form_submit: "שליחת טופס",
  click: "לחיצה",
  button_click: "לחיצה על כפתור",
  outbound_click: "לחיצה חיצונית",
};

/** Hebrew name of a tracked event, or its raw name. */
export function eventDisplayName(eventName: string) {
  return EVENT_NAMES[eventName] || eventName;
}

/** Hebrew name of an event category, or the category itself. */
export function eventCategoryLabel(category: string) {
  return category === "ecommerce"
    ? "איקומרס"
    : category === "custom"
      ? "מותאם"
      : category === "form"
        ? "טופס"
        : category;
}
