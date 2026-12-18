/** Keys, provider errors and a recording runner for the clip fallback tests. */

export const keys = { higgsfieldKeyId: "id", higgsfieldKeySecret: "secret" };
export function paidPlan() {
  return new Error("ElevenLabs 402 paid_plan_required");
}
export function afterSubmit(message: string) {
  return Object.assign(new Error(message), { submitted: true });
}

export function recorder(answers: Record<string, Error | undefined>) {
  const calls: Array<[string, string | null]> = [];
  return {
    calls,
    run: async (provider: string, fallbackFrom: string | null) => {
      calls.push([provider, fallbackFrom]);
      const answer = answers[provider];
      if (answer instanceof Error) {
        throw answer;
      }
      return { provider, fallbackFrom };
    },
  };
}
