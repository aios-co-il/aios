import { Shield } from "lucide-react";
import { Card } from "@/components/ui/card";

/** A full-page message for someone who may not manage this organization's users. */
export function UsersPageNotice({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <div className="container mx-auto py-6">
      <Card className="p-6">
        <div className="text-center">
          <Shield className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h2 className="text-xl font-semibold mb-2">{title}</h2>
          <p className="text-muted-foreground">{message}</p>
        </div>
      </Card>
    </div>
  );
}
