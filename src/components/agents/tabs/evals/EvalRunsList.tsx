import { z } from "zod";
import type { Tables } from "../../../../integrations/supabase/types";
import { CheckCircle2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

/** The latest eval runs; opening one shows each case's result. */
export function EvalRunsList({
  runs,
}: {
  runs: Array<Tables<"agent_eval_runs">> | undefined;
}) {
  return (
    <div className="pt-4 border-t">
      <h4 className="font-medium mb-2">ריצות אחרונות</h4>
      <Accordion type="single" collapsible>
        {(runs ?? []).map((r) => (
          <AccordionItem key={r.id} value={r.id}>
            <AccordionTrigger>
              <div className="flex items-center gap-2 flex-1">
                <Badge
                  variant={r.status === "completed" ? "default" : "secondary"}
                >
                  {r.status}
                </Badge>
                <span className="text-sm">
                  {new Date(r.started_at).toLocaleString("he-IL")}
                </span>
                <span className="text-sm">
                  {r.passed_cases}/{r.total_cases}
                </span>
                {r.avg_score != null && (
                  <Badge variant="outline">avg {r.avg_score}</Badge>
                )}
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="space-y-2">
                {readEvalResults(r.results).map((res, i) => (
                  <EvalCaseResult key={i} res={res} />
                ))}
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}

/** One case of a run: pass or fail, score, input, expected and actual. */
function EvalCaseResult({
  res,
}: {
  res: ReturnType<typeof readEvalResults>[number];
}) {
  return (
    <Card className="p-2 text-xs">
      <div className="flex items-center gap-2 mb-1">
        {res.passed ? (
          <CheckCircle2 className="h-4 w-4 text-green-500" />
        ) : (
          <XCircle className="h-4 w-4 text-destructive" />
        )}
        <Badge variant="outline">{res.score}</Badge>
        <span className="font-medium truncate">{res.input}</span>
      </div>
      <div className="text-muted-foreground">צפוי: {res.expected}</div>
      <div className="text-muted-foreground">בפועל: {res.actual}</div>
      {res.reasoning && <div className="italic mt-1">{res.reasoning}</div>}
    </Card>
  );
}

const text = z.string().optional().catch(undefined);

const evalResult = z.object({
  input: text,
  expected: text,
  actual: text,
  reasoning: text,
  score: z.number().optional().catch(undefined),
  passed: z.boolean().catch(false),
});

/** Evaluation report rows expose concrete score, verdict and text fields. */
function readEvalResults(value: unknown) {
  return z
    .array(z.unknown())
    .catch([])
    .parse(value)
    .flatMap((raw) => {
      const p = evalResult.safeParse(raw);

      return p.success ? [p.data] : [];
    });
}
