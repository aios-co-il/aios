import { describeFetchFailureForLog } from "../fetch-error-log.ts";
import { recallTranscriptToText } from "../recall.ts";

export { describeFetchFailureForLog };

export async function fetchRecallTranscriptText(
  transcriptUrl: string,
): Promise<{ text: string | null; fetchOutcome?: string }> {
  try {
    const trRes = await fetch(transcriptUrl);
    if (trRes.ok) {
      const parsed = recallTranscriptToText(await trRes.json());
      return { text: parsed.trim() ? parsed : null };
    }
    return { text: null, fetchOutcome: `fetch_http_${trRes.status}` };
  } catch (err) {
    return {
      text: null,
      fetchOutcome: describeFetchFailureForLog(err, transcriptUrl),
    };
  }
}
