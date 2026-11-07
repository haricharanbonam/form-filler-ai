import { calculateSimilarity } from './fuzzy';

const BOOLEAN_TRUE_VARIANTS = new Set([
  'yes',
  'true',
  'y',
  '1',
  'agree',
  'i agree',
  'willing',
  'authorized',
  'confirmed',
]);
const BOOLEAN_FALSE_VARIANTS = new Set([
  'no',
  'false',
  'n',
  '0',
  'disagree',
  'i disagree',
  'unwilling',
  'not authorized',
  'denied',
]);

const SYNONYM_GROUPS: Record<string, string[]> = {
  male: ['male', 'man', 'm'],
  female: ['female', 'woman', 'f'],
  'non-binary': ['non-binary', 'non binary', 'other', 'they/them', 'prefer not to say'],
  india: ['india', 'in', 'ind', 'republic of india'],
  'united states': ['united states', 'united states of america', 'usa', 'us', 'u.s.', 'u.s.a.'],
  'united kingdom': ['united kingdom', 'uk', 'great britain', 'gb', 'u.k.'],
  canada: ['canada', 'ca', 'can'],
  karnataka: ['karnataka', 'ka'],
  maharashtra: ['maharashtra', 'mh'],
  delhi: ['delhi', 'dl', 'nct of delhi', 'new delhi'],
  tamilnadu: ['tamil nadu', 'tamilnadu', 'tn'],
  telangana: ['telangana', 'ts', 'tg'],
  california: ['california', 'ca'],
  newyork: ['new york', 'ny'],
  washington: ['washington', 'wa'],
  texas: ['texas', 'tx'],
  'b.tech': ['b.tech', 'btech', 'bachelor of technology', 'b.e.', 'be', 'bachelor of engineering', 'bachelor'],
  'm.s.': ['m.s.', 'ms', 'master of science', 'm.tech', 'mtech', 'master'],
};

function normalize(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchOption(
  rawTarget: string | number | boolean | null | undefined,
  options: string[]
): string | null {
  if (rawTarget === null || rawTarget === undefined || options.length === 0) {
    return null;
  }

  // Handle boolean targets
  if (typeof rawTarget === 'boolean') {
    const desiredSet = rawTarget ? BOOLEAN_TRUE_VARIANTS : BOOLEAN_FALSE_VARIANTS;
    for (const opt of options) {
      const norm = normalize(opt);
      if (desiredSet.has(norm)) return opt;
      const tokens = norm.split(/\s+/);
      if (tokens.some((t) => desiredSet.has(t))) return opt;
    }
    return null;
  }

  const targetStr = String(rawTarget);
  const targetNorm = normalize(targetStr);
  if (!targetNorm) return null;

  // 1. Exact match (case insensitive)
  for (const opt of options) {
    if (normalize(opt) === targetNorm) {
      return opt;
    }
  }

  // 2. Check synonym tables
  for (const [canonical, variants] of Object.entries(SYNONYM_GROUPS)) {
    const targetMatchesGroup =
      normalize(canonical) === targetNorm || variants.some((v) => normalize(v) === targetNorm);

    if (targetMatchesGroup) {
      for (const opt of options) {
        const normOpt = normalize(opt);
        if (normOpt === normalize(canonical) || variants.some((v) => normalize(v) === normOpt)) {
          return opt;
        }
      }
    }
  }

  // 3. Substring containment / Prefix match
  const containsMatches = options.filter((opt) => {
    const norm = normalize(opt);
    return norm.includes(targetNorm) || targetNorm.includes(norm);
  });
  if (containsMatches.length === 1 && containsMatches[0]) {
    return containsMatches[0];
  }

  // 4. Fuzzy similarity (Levenshtein / token coverage)
  let bestOpt: string | null = null;
  let bestScore = 0;
  let secondScore = 0;

  for (const opt of options) {
    const score = calculateSimilarity(targetNorm, normalize(opt));
    if (score > bestScore) {
      secondScore = bestScore;
      bestScore = score;
      bestOpt = opt;
    } else if (score > secondScore) {
      secondScore = score;
    }
  }

  // If score >= 0.75 and clearly better than runner up (disambiguation)
  if (bestOpt && bestScore >= 0.75 && (bestScore - secondScore >= 0.05 || bestScore >= 0.95)) {
    return bestOpt;
  }

  return null;
}
