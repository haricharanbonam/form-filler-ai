/**
 * Adapted from ref/gforms-muratalperen/scripts/GoogleForm.js (MIT License)
 * Murat Serhat Alperen (2021)
 */

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i]![j] = dp[i - 1]![j - 1]!;
      } else {
        dp[i]![j] = Math.min(
          dp[i - 1]![j]! + 1,
          dp[i]![j - 1]! + 1,
          dp[i - 1]![j - 1]! + 1
        );
      }
    }
  }

  return dp[m]![n]!;
}

export function wholeStringSimilarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1.0;
  const distance = levenshteinDistance(a, b);
  return 1.0 - distance / maxLen;
}

export function tokenCoverageSimilarity(a: string, b: string, threshold = 0.75): number {
  const ta = a.split(/\s+/).filter(Boolean);
  const tb = b.split(/\s+/).filter(Boolean);
  if (ta.length === 0 || tb.length === 0) return 0;

  const [few, many] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  let total = 0;

  for (const token of few) {
    let best = 0;
    for (const candidate of many) {
      const score = wholeStringSimilarity(token, candidate);
      if (score > best) best = score;
    }
    if (best < threshold) return 0;
    total += best;
  }

  return total / few.length;
}

export function calculateSimilarity(a: string, b: string): number {
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  if (normA === normB) return 1.0;
  return Math.max(
    wholeStringSimilarity(normA, normB),
    tokenCoverageSimilarity(normA, normB)
  );
}
