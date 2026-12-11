import { FileText, Languages, Phone, RotateCcw, Scissors } from "lucide-react";

// AI Agent step configuration
export const AI_ENGINES = [
  { value: "google/gemini-2.5-flash", label: "Gemini 2.5 Flash" },
  { value: "google/gemini-2.5-flash-lite", label: "Gemini 2.5 Flash Lite" },
  { value: "google/gemini-2.5-pro", label: "Gemini 2.5 Pro" },
  { value: "google/gemini-3-flash-preview", label: "Gemini 3 Flash" },
  { value: "google/gemini-3-pro-preview", label: "Gemini 3 Pro" },
  { value: "openai/gpt-5", label: "GPT-5" },
  { value: "openai/gpt-5-mini", label: "GPT-5 Mini" },
  { value: "openai/gpt-5-nano", label: "GPT-5 Nano" },
  { value: "openai/gpt-5.2", label: "GPT-5.2" },
];

export const QUICK_TEMPLATES = [
  {
    icon: Phone,
    label: "📱 פרמוט טלפון",
    text: "פרמט את מספר הטלפון {{phone}} לפורמט בינלאומי +972XXXXXXXXX. החזר רק את המספר המפורמט.",
  },
  {
    icon: Scissors,
    label: "✂️ הפרדת שם",
    text: 'הפרד את {{contact_name}} לשם פרטי ושם משפחה. החזר JSON בפורמט: {"first_name": "...", "last_name": "..."}',
  },
  {
    icon: Languages,
    label: "🌐 תרגום לעברית",
    text: "תרגם את {{contact_name}} לעברית. החזר רק את השם המתורגם.",
  },
  {
    icon: FileText,
    label: "📝 סיכום טקסט",
    text: "סכם את הטקסט הבא בצורה תמציתית:\n{{notes}}",
  },
  {
    icon: RotateCcw,
    label: "🔄 המרת פורמט",
    text: "המר את הנתונים הבאים לפורמט JSON מובנה:\n{{notes}}",
  },
];

export const OUTPUT_FORMATS = [
  { value: "text", label: "טקסט חופשי" },
  { value: "single_reply", label: "תשובה אחת ישירה" },
  { value: "json", label: "JSON מובנה" },
  { value: "single_value", label: "ערך בודד" },
];
