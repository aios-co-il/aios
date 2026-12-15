import { ExternalLink, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** What DataForSEO is, its advantages and sample pricing. */
export function SerpApiInfoCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Zap className="h-5 w-5" />
          מה זה DataForSEO?
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          DataForSEO הוא שירות מעקב דירוגים מקצועי שמאפשר לך לקבל את המיקום
          המדויק של האתר שלך בגוגל בזמן אמת. המחיר נמוך משמעותית מ-SerpAPI
          ושירותים דומים.
        </p>
        <div className="space-y-2">
          <h4 className="font-medium">יתרונות:</h4>
          <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
            <li>מיקום מדויק בזמן אמת</li>
            <li>מחיר Pay-as-you-go (~$0.0015 לחיפוש)</li>
            <li>היסטוריית מיקומים וגרפים</li>
            <li>מעקב אחרי מתחרים</li>
            <li>תמיכה בכל המדינות והשפות</li>
          </ul>
        </div>
        <div className="space-y-2">
          <h4 className="font-medium">תמחור לדוגמה:</h4>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• 1,000 ביטויים: ~$1.50</li>
            <li>• 5,000 ביטויים: ~$7.50</li>
            <li>• 10,000 ביטויים: ~$15</li>
          </ul>
        </div>
        <Button variant="outline" asChild className="w-full">
          <a
            href="https://app.dataforseo.com/api-access"
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink className="h-4 w-4 mr-2" />
            קבל גישת API ב-DataForSEO
          </a>
        </Button>
      </CardContent>
    </Card>
  );
}
