/** A curl command that posts payload.json to the automation's webhook. */
export function CurlExample({ webhookUrl }: { webhookUrl: string }) {
  return (
    <details className="rounded-md border bg-background/70 p-2">
      <summary className="cursor-pointer text-right text-xs font-medium">
        דוגמת curl
      </summary>
      <pre
        dir="ltr"
        className="mt-2 overflow-x-auto whitespace-pre-wrap text-left text-[10px]"
      >
        {`curl -X POST '${webhookUrl}' \\
  -H 'Content-Type: application/json' \\
  -H 'x-webhook-secret: YOUR_SECRET' \\
  --data-binary @payload.json`}
      </pre>
      <p className="mt-1 text-right text-[10px] text-muted-foreground">
        שמור את ה-JSON למעלה בקובץ payload.json ושלח.
      </p>
    </details>
  );
}
