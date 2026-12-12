import { MousePointer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { eventCategoryLabel, eventDisplayName, eventIcon } from "../display";
import type { EventTotal } from "../queries/events";

/** Table of tracked events with count and total value. */
export function EventsCard({ events }: { events: Array<EventTotal> }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <MousePointer className="h-4 w-4" />
          אירועים
        </CardTitle>
      </CardHeader>
      <CardContent>
        {events.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">אירוע</TableHead>
                <TableHead className="text-right">קטגוריה</TableHead>
                <TableHead className="text-center">כמות</TableHead>
                <TableHead className="text-right">שווי כולל</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {events.map((event) => (
                <TableRow key={event.name}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      {eventIcon(event.name)}
                      {eventDisplayName(event.name)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {eventCategoryLabel(event.category)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">{event.count}</TableCell>
                  <TableCell className="text-right">
                    {event.totalValue > 0
                      ? `₪${event.totalValue.toLocaleString()}`
                      : "-"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="text-muted-foreground text-center py-4">
            אין אירועים בטווח התאריכים הנבחר
          </p>
        )}
      </CardContent>
    </Card>
  );
}
