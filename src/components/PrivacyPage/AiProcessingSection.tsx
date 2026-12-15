const AI_DATA_FLOWS = [
  {
    feature: "Invoice import from Gmail",
    flow: "the invoice attachment (PDF or image) and, for the daily import, the subject, sender and body text of that message are sent to OpenAI to extract the invoice details (supplier, date, amount). The Gmail connection sends no other Gmail content to an AI provider.",
  },
  {
    feature: "Carmen assistant",
    flow: "when you ask Carmen about your calendar, Google Ads or Search Console data, or about your Meta pages, ads, leads and comments, the content needed for the answer is sent to the AI model your organization selected: Google Gemini, Anthropic Claude or OpenAI by default, or another provider your organization configures, such as OpenRouter or xAI. If that provider is unavailable, the request continues with another provider your organization configured.",
  },
  {
    feature: "Carmen memory",
    flow: "Carmen remembers facts and preferences from your conversations. The conversation text, which can include those answers, is sent to OpenAI to extract and index them.",
  },
  {
    feature: "Carmen voice",
    flow: "when you talk to Carmen by voice, your spoken questions and her answers are processed by OpenAI or ElevenLabs for speech recognition and speech.",
  },
];

export function AiProcessingSection() {
  return (
    <>
      <h3 className="text-lg font-medium mt-4 mb-2">AI processing</h3>
      <p className="mb-2">
        Some features send data from your connected accounts to an AI provider.
        They run only when you use them or turn them on:
      </p>
      <ul className="list-disc pl-6 space-y-2">
        {AI_DATA_FLOWS.map(({ feature, flow }) => (
          <li key={feature}>
            <strong>{feature}:</strong> {flow}
          </li>
        ))}
      </ul>
      <p className="mt-2">
        AIOS sends this data through the providers&apos; APIs only to provide
        these features to you. It is not sent for advertising or to train
        generalized AI models.
      </p>
    </>
  );
}
