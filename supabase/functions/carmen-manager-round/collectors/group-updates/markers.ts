/**
 * Words that make a one-word group message ("מאשר") count toward a group's
 * digest (substantive.ts). They never decide what goes on the card: the model
 * does (digest.ts).
 */
const MARKER =
  /תקציב|₪|\d[\d,]*\s*(?:ש"ח|שח|שקל)|מאשר|מאושר|אישרתי|אושר|מסכימ|סגרנו|יאללה תעלו|החלטנו|הוחלט|לעצור|להפסיק|נעצור|הולכים על|נתחיל|באנר|קריאייטיב|קריאטיב|סרטון|עיצוב|מודעה|גרפיקה|אפשר ל|תוכל[יו]? ל|צריך ש|צריכה ש|מבקש|נא ל/;

/** True when the text carries any marker. */
export function hasMarker(text: string): boolean {
  return MARKER.test(text);
}
