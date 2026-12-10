/**
 * Safely parse a findings array from an LLM response.
 * Models may add prose or Markdown fences around otherwise valid JSON.
 */
export function parseFindingsResponse(content: unknown, reviewer: string): any[] {
  const responseText = Array.isArray(content)
    ? content
        .map((part: any) => {
          if (typeof part === "string") return part;
          if (part && typeof part.text === "string") return part.text;
          return "";
        })
        .filter(Boolean)
        .join("\\n")
    : typeof content === "string"
      ? content
      : String(content ?? "");

  const cleaned = responseText
    .replace(/```(?:json)?/gi, "")
    .trim();

  // Find the first JSON array and extract it without including trailing prose.
  const start = cleaned.indexOf("[");
  if (start === -1) {
    console.error(`[${reviewer}] LLM response did not contain a JSON array:`, cleaned.slice(0, 500));
    return [];
  }

  let depth = 0;
  let inString = false;
  let escaped = false;
  let end = -1;

  for (let i = start; i < cleaned.length; i++) {
    const char = cleaned[i];

    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }

    if (char === '"') inString = true;
    else if (char === "[") depth++;
    else if (char === "]") {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }

  if (end === -1) {
    console.error(`[${reviewer}] LLM response contained an incomplete JSON array:`, cleaned.slice(start, start + 500));
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
    if (!Array.isArray(parsed)) {
      console.error(`[${reviewer}] Parsed LLM response was not an array.`);
      return [];
    }
    return parsed.filter(
      (finding): finding is Record<string, unknown> =>
        !!finding &&
        typeof finding === "object" &&
        typeof (finding as Record<string, unknown>).title === "string" &&
        typeof (finding as Record<string, unknown>).suggestion === "string"
    );
  } catch (error) {
    console.error(`[${reviewer}] Failed to parse extracted JSON array:`, error);
    return [];
  }
}
