type NavigationArgs = { destination?: string; app?: string; mode?: string };
type NavigationLink = { app: string; url: string };

const MAX_DESTINATION = 200;
/** Places that Waze keeps under its own names; Google Maps has no link to them. */
const SAVED_PLACES = ["home", "work"];
const OTHER_MODES = ["walking", "transit"];

/**
 * Links that open a route on the phone of whoever taps them. Builds text only: no data is read and
 * nothing is sent, so every caller may use it.
 */
export function executeGetNavigationLink(args: NavigationArgs) {
  const destination = readDestination(args.destination);
  if (!destination) {
    return { error: "לא נאמר לאן לנווט. צריך destination: כתובת או שם מקום." };
  }
  const mode = OTHER_MODES.find((known) => known === args.mode) ?? "driving";
  const driving = mode === "driving";
  if (args.app === "waze" && !driving) {
    return { error: "ב-Waze יש רק נהיגה. אפשר להציע גוגל מפות." };
  }

  const links: Array<NavigationLink> = [];
  if (driving && args.app !== "google_maps") {
    links.push({ app: "Waze", url: wazeUrl(destination) });
  }
  if (args.app !== "waze" && !SAVED_PLACES.includes(destination)) {
    links.push({ app: "גוגל מפות", url: googleMapsUrl(destination, mode) });
  }
  if (links.length === 0) {
    return {
      error:
        "בגוגל מפות צריך כתובת, ולא רק בית או עבודה. לשאול את המשתמש מה הכתובת.",
    };
  }
  return {
    destination,
    links,
    note: "הניווט עוד לא נפתח: הוא נפתח כשהמשתמש לוחץ על הקישור בטלפון. אם Waze מציגה כמה תוצאות, הוא בוחר בה את המקום.",
  };
}

/** One line of text; home and work in the spelling Waze knows. */
function readDestination(value: unknown): string {
  const text = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_DESTINATION);
  const place = text.toLowerCase();
  return SAVED_PLACES.includes(place) ? place : text;
}

/** https://developers.google.com/waze/deeplinks */
function wazeUrl(destination: string): string {
  const where = SAVED_PLACES.includes(destination)
    ? `favorite=${destination}`
    : `q=${encodeURIComponent(destination)}`;
  return `https://waze.com/ul?${where}&navigate=yes`;
}

/** https://developers.google.com/maps/documentation/urls/get-started#directions-action */
function googleMapsUrl(destination: string, mode: string): string {
  // Public transport has no turn by turn: its routes are shown.
  const start = mode === "transit" ? "" : "&dir_action=navigate";
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=${mode}${start}`;
}
