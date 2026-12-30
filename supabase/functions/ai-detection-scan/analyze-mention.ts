const AI_GATEWAY_URL = "https://api.openai.com/v1/chat/completions";

/** How the brand is mentioned in an answer: tone, place in a list and an excerpt. */
export async function analyzeMention(
  apiKey: string,
  responseText: string,
  brandName: string,
  keywords: Array<string>,
): Promise<{ sentiment: string; position: number | null; snippet: string }> {
  try {
    const analysisResponse = await fetch(AI_GATEWAY_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `Analyze how the brand "${brandName}" (keywords: ${keywords.join(", ")}) is mentioned in the following AI response. Return JSON only: {"sentiment": "positive"|"neutral"|"negative", "position": <number or null - position in list if applicable>, "snippet": "<relevant 1-2 sentence excerpt>"}`,
          },
          { role: "user", content: responseText },
        ],
      }),
    });

    if (!analysisResponse.ok) {
      return {
        sentiment: "neutral",
        position: null,
        snippet: responseText.substring(0, 200),
      };
    }

    const data = await analysisResponse.json();
    const content = data.choices?.[0]?.message?.content || "";

    // Extract JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        sentiment: parsed.sentiment || "neutral",
        position: parsed.position || null,
        snippet: parsed.snippet || responseText.substring(0, 200),
      };
    }
  } catch (e) {
    console.error("Analysis error:", e);
  }

  return {
    sentiment: "neutral",
    position: null,
    snippet: responseText.substring(0, 200),
  };
}
