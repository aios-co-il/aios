import { describe, expect, it } from "vitest";
import { campaignContinent, type Continent } from "./campaignContinent";

/** Echo's Google Ads campaigns, as the account names them. */
const ECHO: Array<[string, Continent]> = [
  ["טיול משפחות לטנזניה בחנוכה - חיפוש", "africa"],
  ["טיול לפטגוניה - Pmax", "america"],
  ["טיול לקרנבלים באירופה - Pmax", "europe"],
  ["טיול לדרום הודו - Pmax", "asia"],
  ["שייט באיים הפולינזיים - Pmax", "oceania"],
  ["ויאטנם קמבודיה - מקס", "asia"],
  ["טיול לארגנטינה, צ'ילה וברזיל - Pmax", "america"],
  ["טיול למקסיקו וגואטמלה - Pmax", "america"],
  ["טיול ליפן בפריחת הדובדבן - Pmax", "asia"],
  ["טיול לניקרגואה, הונדורס ובליז - Pmax", "america"],
  ["טיול לצפון ארגנטינה, צ׳ילה ואי הפסחא - Pmax", "america"],
  ["טיול לשלוש הגויאנות - Pmax", "america"],
  ["טיול לסרי לנקה צפון ודרום - Pmax", "asia"],
  ["טיול לגאנה, טוגו ובנין - Pmax", "africa"],
  ["טיול לניו זילנד - Pmax", "oceania"],
  ["טיול לאי מדיירה בסימן קרנבל וטבע - Pmax", "europe"],
  ["טיול לאיסלנד בחורף - Pmax", "europe"],
  ["טיול לטאיוואן - Pmax", "asia"],
  ["טיול לאיים האזוריים - Pmax", "europe"],
  ["מערב ארצות הברית - Pmax", "america"],
  ["טיול לפרו ובוליביה - Pmax", "america"],
  ["הטיול המקיף לאינדונזיה", "asia"],
  ["טיול למאוריציוס וראוניון - Pmax", "africa"],
  ["שייט באיי סיישל - Pmax", "africa"],
  ["טיול לטג'יקיסטן - Pmax", "asia"],
  ["טיול ללאוס - Pmax", "asia"],
  ["קמפיין - אתיופיה סרטון", "africa"],
  ["שייט לאנטארקטיקה", "antarctica"],
  ["טיולי חורף - Pmax", "general"],
  ["טיולי טרקים - Pmax", "general"],
  // Names the dashboard left in "כללי" (Production, 2026-12-07).
  ["טיול לאזרבייג'ן - Pmax", "asia"],
  ["טיול לאיים הקנריים בזמן הקרנבל - Pmax", "europe"],
  ["טיול לפלופונז בתקופת הקרנבל בפטראס - Pmax", "europe"],
  ["Lemur Convs - טיול לפולפונזיה - 1.9.26", "europe"],
  ["Lemur Convs - 4.7.26 - מסע לבלטיות", "europe"],
  ["Lemur Convs - מסע לשבדיה  - 4.7.26", "europe"],
  ["Lemur Convs - טיול לביאנלה - 10.7.26", "europe"],
  ["Lemur Convs - טרק בקאנריים - 5.8.26", "europe"],
  ["אקו לייב - לאנזרוטה ולה פאלמה - 1.12.26", "europe"],
  ["Lemur Convs - טיול לאוזביקסטין - 18.8.26", "asia"],
  ["Lemur Convs - 19/4/26 -  טרק לפמיר", "asia"],
  ["פסטיבל הקרח בחרבין - Фестиваль льда и снега в Харбине", "asia"],
  ["Lemur Convs - טיול לאמירויות - 24.9.26", "asia"],
  ["שאלה לקהל - איפה אנחנו קרג׳יסטן - 9.7.26", "asia"],
  ["אקו לייב - הרצאה שנייה - אוורסט", "asia"],
  ["Lemur Convs - 2/9/26 - טיול לטנזינה", "africa"],
  ["Lemur Convs - טיול למדגקסר - 3.8.26", "africa"],
  ["Lemur Convs -13.9.26 - טרק קילמנג׳רו חדש", "africa"],
  ["Lemur Convs -  21.7.26 - אנטרטיקה חדש", "antarctica"],
  ["Lemur Engaged 1/8/26 - קמפיין שיח - וידאו מהסלאר", "america"],
  ["סמואה ונואטו ופיג׳י - וידאו - לידים", "oceania"],
  ["Lemur Convs - 19/9/26 - מסעות החורף של אקו", "general"],
  ["Lemur Traffic - קמפיין דרושים טראפיק - 13.5.26", "general"],
];

describe("campaignContinent", () => {
  it.each(ECHO)("places %s in %s", (name, continent) => {
    expect(campaignContinent(name)).toBe(continent);
  });

  it("matches a destination only as a whole word", () => {
    expect(campaignContinent("פרובנס בקיץ")).toBe("general");
    expect(campaignContinent("Brand search")).toBe("general");
  });

  it("takes the destination the name mentions first", () => {
    expect(campaignContinent("דרום אפריקה ומאוריציוס")).toBe("africa");
    expect(campaignContinent("יפן ופרו")).toBe("asia");
  });

  it("puts North, Central and South America in one continent", () => {
    expect(campaignContinent("קובה ופרו")).toBe("america");
    expect(campaignContinent("טיול לקנדה ואלסקה")).toBe("america");
    expect(campaignContinent("טיול לפטגוניה")).toBe("america");
  });
});
