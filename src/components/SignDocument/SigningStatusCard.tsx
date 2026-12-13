import { CheckCircle, XCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

/** Shown instead of the document: a load error, a bad link, an answer already given, or a closed document. */
export function SigningStatusCard({
  signed,
  title,
  message,
}: {
  signed: boolean;
  title: string;
  message: string | undefined;
}) {
  return (
    <div
      className="min-h-screen grid place-items-center bg-background p-4"
      dir="rtl"
    >
      <Card className="max-w-md w-full">
        <CardContent className="p-8 text-center">
          {signed ? (
            <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
          ) : (
            <XCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          )}
          <h2 className="text-xl font-bold mb-2">{title}</h2>
          <p className="text-muted-foreground">{message}</p>
        </CardContent>
      </Card>
    </div>
  );
}
