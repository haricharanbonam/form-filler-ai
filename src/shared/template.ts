import type { FieldKind, UserProfile } from './types';
import { formatProfileValue, isMetadataPath, resolveProfilePath } from './profile';

const PLACEHOLDER_REGEX = /\{([a-zA-Z0-9_.[\]]+)\}/g;

export function extractPlaceholders(template: string): string[] {
  const matches: string[] = [];
  let match: RegExpExecArray | null;
  const regex = new RegExp(PLACEHOLDER_REGEX.source, 'g');
  while ((match = regex.exec(template)) !== null) {
    if (match[1]) {
      matches.push(match[1]);
    }
  }
  return matches;
}

export function validateTemplatePlaceholders(template: string, availableKeys: Set<string>): boolean {
  const placeholders = extractPlaceholders(template);
  if (placeholders.length === 0) return false;
  return placeholders.every((key) => !isMetadataPath(key) && availableKeys.has(key));
}

export function renderTemplate(
  template: string,
  profile: UserProfile,
  kind?: FieldKind
): string {
  const rendered = template.replace(PLACEHOLDER_REGEX, (_, key) => {
    const raw = resolveProfilePath(profile, key);
    const formatted = formatProfileValue(raw, key, profile, kind);
    if (formatted === null) return '';
    return String(formatted).trim();
  });

  // Clean up dangling commas, double spaces, leading/trailing punctuation
  return rendered
    .replace(/\s*,\s*,\s*/g, ', ')
    .replace(/^[\s,.-]+|[\s,.-]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
