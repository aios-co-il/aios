import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  prepareOrgVoiceAgent,
  readOrgVoiceAgentDate,
  reportLines,
} from "./orgVoiceAgent";

/** The org's own agent for voice calls in the app. Super admins only (the server checks too). */
export function OrgVoiceAgentSection({ tenantId }: { tenantId: string }) {
  const queryClient = useQueryClient();
  const queryKey = ["org-voice-agent", tenantId];
  const preparedAt = useQuery({
    queryKey,
    queryFn: () => readOrgVoiceAgentDate(tenantId),
  });
  const prepare = useMutation({
    mutationFn: () => prepareOrgVoiceAgent(tenantId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  return (
    <section className="space-y-2 border-t pt-3">
      <h3 className="text-sm font-medium">סוכן לשיחות קוליות</h3>
      <p className="text-sm text-muted-foreground">
        {statusText(preparedAt)} הכפתור בודק את המפתחות של הארגון ומעתיק את
        הסוכן הקולי לחשבון ElevenLabs שלו, גם לפני שעוברים למפתחות הארגון.
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={prepare.isPending}
        onClick={() => prepare.mutate()}
      >
        {buttonText(prepare.isPending, Boolean(preparedAt.data))}
      </Button>
      <div role="status" className="space-y-1 text-sm">
        {prepare.data &&
          reportLines(prepare.data).map((line) => <p key={line}>{line}</p>)}
      </div>
      {prepare.isError && (
        <p role="alert" className="text-sm text-destructive">
          הכנת הסוכן נכשלה: {prepare.error.message}
        </p>
      )}
    </section>
  );
}

function buttonText(pending: boolean, prepared: boolean): string {
  if (pending) {
    return "מכין את הסוכן...";
  }
  return prepared ? "לעדכן את הסוכן הקולי" : "להכין סוכן קולי";
}

function statusText({
  data,
  isError,
  isPending,
}: {
  data: string | null | undefined;
  isError: boolean;
  isPending: boolean;
}): string {
  if (isPending) {
    return "";
  }
  if (isError) {
    return "טעינת מצב הסוכן נכשלה.";
  }
  return data
    ? `הסוכן הוכן ב-${new Date(data).toLocaleDateString("he-IL")}.`
    : "עדיין לא הוכן סוכן, ובלעדיו שיחות על המפתחות של הארגון עוברות לקול של OpenAI.";
}
