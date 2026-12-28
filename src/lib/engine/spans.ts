// Adapted from hridaydedhia/BriefReady_BroWeCooked; user-authorized reuse.
interface TextSpan {
  text: string;
  start: number;
  end: number;
}

const SPECIFIC_FEATURE_REGEX =
  /\b(website|web\s*app|app|portal|platform|store|shop|ecommerce|dashboard|landing\s*page|booking|bookings|reserve|reservation|waitlist|queue|meeting|meetings|consult|consultation|appointment|calendar|schedule|navigat|search|filter|checkout|payment|cart|chat|message|messaging|upload|portfolio|gallery|blog|map|3d|animation|form|enquiry|inquiry|crm|analytics|report|notification|profile|account|login|sign\s*in)\b/i;

const GENERIC_FILLER_BRIEF_REGEX =
  /^(make|build|create|design)\s+(me\s+)?(a|an)?\s*(nice|cool|good|great|awesome|modern|simple)?\s*(site|website|app|something|thing|page)\.?$/i;

/**
 * Splits a brief into natural spans using punctuation, ellipses, and coordinating
 * conjunctions while slicing directly from `originalBrief` so every extracted
 * quote is guaranteed to be a verbatim substring.
 */
export function extractVerbatimSpans(originalBrief: string): TextSpan[] {
  const spans: TextSpan[] = [];
  const separator =
    /\s*(?:[.!?]+|\.\.\.|;|\n+|,\s*(?:and|but|also|plus)\s+|\s+(?:and then|as well as)\s+|\s+\band\b\s+(?=(?:it|the|we|you|users|visitors|customers|they|my|our|booking|bookings|meeting|meetings|will|should|must|can)\b))/gi;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = separator.exec(originalBrief)) !== null) {
    const rawSlice = originalBrief.slice(lastIndex, match.index);
    const trimmed = rawSlice.trim();
    if (trimmed.length >= 6) {
      const leadOffset = rawSlice.indexOf(trimmed);
      spans.push({
        text: trimmed,
        start: lastIndex + leadOffset,
        end: lastIndex + leadOffset + trimmed.length,
      });
    }
    lastIndex = match.index + match[0].length;
  }

  const tailRaw = originalBrief.slice(lastIndex);
  const tailTrimmed = tailRaw.trim();
  if (tailTrimmed.length >= 6) {
    const leadOffset = tailRaw.indexOf(tailTrimmed);
    spans.push({
      text: tailTrimmed,
      start: lastIndex + leadOffset,
      end: lastIndex + leadOffset + tailTrimmed.length,
    });
  }

  return spans;
}
