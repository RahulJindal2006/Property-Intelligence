/**
 * How well `query` matches `text`, or -1 if it does not. Every word of the query must appear;
 * a match at the start of a word scores higher than one in the middle.
 */
export function score(query: string, text: string): number {
  const haystack = text.toLowerCase();
  let total = 0;
  for (const word of query.toLowerCase().split(/\s+/).filter(Boolean)) {
    const at = haystack.indexOf(word);
    if (at < 0) return -1;
    const startsWord = at === 0 || /[\s_\-/(]/.test(haystack[at - 1]);
    total += (startsWord ? 3 : 1) + (at === 0 ? 2 : 0) + word.length / Math.max(haystack.length, 1);
  }
  return total;
}
