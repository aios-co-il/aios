/** What the session does, above the settings. */
export function CarmenSessionIntro() {
  return (
    <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-3 space-y-1">
      <p className="text-sm font-semibold text-purple-400 text-right">
        שיחת סוכן AI ב-WhatsApp
      </p>
      <p className="text-xs text-muted-foreground text-right">
        כשמשתמש שולח את מילת ההפעלה, הסוכן יפתח שיחה אינטראקטיבית ויזכור את כל
        השיחה עד שהמשתמש כותב את מילת הסיום.
      </p>
    </div>
  );
}

/** How a session runs, below the settings. */
export function CarmenSessionSummary() {
  return (
    <div className="bg-muted/30 rounded-lg p-3 space-y-1">
      <p className="text-xs font-medium text-right">איך זה עובד?</p>
      <ul className="text-xs text-muted-foreground space-y-1 text-right list-none">
        <li>• משתמש שולח את מילת ההפעלה → הסוכן מקבל שליטה</li>
        <li>• כל הודעה באותו צ'אט מועברת ישירות לסוכן</li>
        <li>• הסוכן זוכר את כל השיחה (היסטוריית שיחה מלאה)</li>
        <li>• מילת סיום או timeout → השיחה נסגרת</li>
        <li>• 🔒 הסוכן יגיב אך ורק למקור שהוגדר כאן</li>
      </ul>
    </div>
  );
}
