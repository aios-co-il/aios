const MAIN_SERVICE_PROVIDERS = [
  "Supabase - אחסון מידע ואימות משתמשים",
  "Google - יומן, Google Ads, Analytics, Search Console, Gmail",
  "Meta (Facebook / Instagram) - לידים, מודעות, דפים ותוכן",
  "Green API - אינטגרציית WhatsApp",
  "ManyChat - אוטומציות הודעות",
  "OpenAI - חילוץ פרטי חשבוניות מקבצים מצורפים ומהודעות חשבונית ב-Gmail, וזיכרון השיחות של כרמן",
  "ספקי בינה מלאכותית לעוזרת כרמן - Google Gemini, Anthropic Claude או OpenAI, או ספק אחר שהארגון שלך הגדיר (למשל OpenRouter או xAI)",
  "OpenAI או ElevenLabs - זיהוי דיבור והקראה קולית בשיחה קולית עם כרמן",
];

export function MainServiceProviders() {
  return (
    <>
      <h3 className="text-lg font-medium mt-4 mb-2">ספקי שירות עיקריים</h3>
      <ul className="list-disc pr-6 space-y-1">
        {MAIN_SERVICE_PROVIDERS.map((provider) => (
          <li key={provider}>{provider}</li>
        ))}
      </ul>
    </>
  );
}
