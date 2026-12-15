import {
  DRAFT,
  kind,
  page,
  sectionId,
  slug,
  tool,
  version,
} from "./site-fields.ts";

/**
 * Editing the AIOS marketing site (docs/site-cms-plan.md §3.7): drafts only, through the same
 * validation as the editing screen; site_publish opens an approval card.
 */
export const siteTools = [
  tool(
    "site_list_documents",
    "רשימת העמודים, הפוסטים והעיצוב של אתר AIOS, עם הגרסה ואם יש שינויים שלא פורסמו.",
    {},
    [],
  ),
  tool(
    "site_get_document",
    "התוכן הנוכחי (טיוטה) של עמוד, פוסט, עיצוב או תפריט באתר AIOS, עם הגרסה שלו. קוראים לפני כל שינוי.",
    { kind, slug },
    ["kind"],
  ),
  tool(
    "site_get_schema",
    "מבנה השדות של סוג מסמך, או של סוג סקשן (kind=section עם section_type; בלי section_type מחזיר את רשימת הסוגים). קוראים לפני הוספת סקשן או פוסט.",
    {
      kind: {
        type: "string",
        enum: ["page", "post", "theme", "chrome", "section"],
      },
      section_type: { type: "string" },
    },
    ["kind"],
  ),
  tool(
    "site_update_section",
    `משנה שדות בסקשן אחד בעמוד. props: רק השדות שמשתנים; שדה שנשלח מחליף את הערך הקודם, ורשימה נשלחת במלואה. ${DRAFT}`,
    {
      page,
      section_id: sectionId,
      props: { type: "object" },
      expected_version: version,
    },
    ["page", "section_id", "props", "expected_version"],
  ),
  tool(
    "site_add_section",
    `מוסיף סקשן מהספרייה לעמוד, אחרי after_section_id או בסוף. props לפי site_get_schema. ${DRAFT}`,
    {
      page,
      section_type: { type: "string" },
      props: { type: "object" },
      section_id: { type: "string", description: "מזהה רצוי (אופציונלי)" },
      after_section_id: sectionId,
      expected_version: version,
    },
    ["page", "section_type", "props", "expected_version"],
  ),
  tool(
    "site_move_section",
    `מזיז סקשן למקום אחר בעמוד (to_index מתחיל ב-0). ${DRAFT}`,
    {
      page,
      section_id: sectionId,
      to_index: { type: "integer" },
      expected_version: version,
    },
    ["page", "section_id", "to_index", "expected_version"],
  ),
  tool(
    "site_hide_section",
    `מסתיר סקשן (hidden=true) או מחזיר אותו (hidden=false). ${DRAFT}`,
    {
      page,
      section_id: sectionId,
      hidden: { type: "boolean" },
      expected_version: version,
    },
    ["page", "section_id", "hidden", "expected_version"],
  ),
  tool(
    "site_update_theme",
    `משנה את העיצוב: צבעים, פונטים, גדלים, רדיוס. changes: רק מה שמשתנה, למשל {"colors":{"accent":"#0a7d4f"}}. ${DRAFT}`,
    { changes: { type: "object" }, expected_version: version },
    ["changes", "expected_version"],
  ),
  tool(
    "site_create_post",
    `פוסט חדש באקדמיה. post: כל השדות לפי site_get_schema kind=post. ${DRAFT}`,
    {
      slug: {
        type: "string",
        description: "אותיות קטנות באנגלית, ספרות ומקפים",
      },
      post: { type: "object" },
    },
    ["slug", "post"],
  ),
  tool(
    "site_update_post",
    `משנה שדות בפוסט קיים. changes: רק השדות שמשתנים. ${DRAFT}`,
    { slug, changes: { type: "object" }, expected_version: version },
    ["slug", "changes", "expected_version"],
  ),
  tool(
    "site_upload_media_from_url",
    "מעלה תמונה או סרטון mp4 מכתובת https לספריית האתר (עד 15MB) ומחזיר media:<path> לשים בשדה תמונה או סרטון.",
    {
      url: { type: "string" },
      alt: { type: "string", description: "תיאור התמונה" },
    },
    ["url"],
  ),
  tool(
    "site_preview_link",
    "קישור לתצוגה של הטיוטות באתר, לשעתיים. path: הדף להציג, למשל / או /academy/<slug>.",
    { path: { type: "string" } },
    [],
  ),
  tool(
    "site_publish",
    "מבקש לפרסם מסמך באתר: לא מפרסם מיד. נוצרת בקשת אישור עם קישור תצוגה, והמסמך עולה רק אחרי שאדם אישר (execute_pending_approval).",
    { kind, slug },
    ["kind"],
  ),
];
