import { z } from 'zod';
import type {
  FieldKind,
  ProfileFieldMetadata,
  ProfileKeyDef,
  ProfileKeyType,
  ProfilePrimitive,
  ProfileValue,
  UserProfile,
} from './types';

export const PROFILE_META_KEY = '_meta';

export const DEFAULT_PROFILE_KEY_DEFS: ProfileKeyDef[] = [
  { key: 'full_name', description: "User's full legal name (first, middle, last)", type: 'string', computed: true },
  { key: 'first_name', description: "User's first name / given name", type: 'string' },
  { key: 'middle_name', description: "User's middle name", type: 'string' },
  { key: 'last_name', description: "User's last name / surname / family name", type: 'string' },
  { key: 'email', description: "User's primary contact email address", type: 'string' },
  { key: 'phone', description: "User's full telephone/mobile number with country code", type: 'string' },
  { key: 'phone_country_code', description: 'Phone dialing country code, e.g. +91 or +1', type: 'string' },
  { key: 'phone_national', description: 'National 10-digit mobile number without country code', type: 'string' },
  { key: 'dob', description: 'Date of birth in YYYY-MM-DD ISO format', type: 'date' },
  { key: 'gender', description: 'Gender identity (Male, Female, Non-binary, etc.)', type: 'enum' },
  { key: 'address_line1', description: 'Primary street address line', type: 'string' },
  { key: 'house_no', description: 'House, apartment, flat, or building number', type: 'string' },
  { key: 'street', description: 'Street name or road name', type: 'string' },
  { key: 'locality', description: 'Locality, neighborhood, area, or sector', type: 'string' },
  { key: 'city', description: 'City, town, or village', type: 'string' },
  { key: 'district', description: 'District or county', type: 'string' },
  { key: 'state', description: 'State, province, or region', type: 'string' },
  { key: 'pincode', description: 'Postal code / ZIP code / PIN code', type: 'string' },
  { key: 'country', description: 'Country of residence', type: 'string' },
  { key: 'full_address', description: 'Complete formatted postal address combined into a single text block', type: 'string', computed: true },
  { key: 'linkedin_url', description: 'URL to public LinkedIn profile', type: 'string' },
  { key: 'github_url', description: 'URL to public GitHub profile', type: 'string' },
  { key: 'portfolio_url', description: 'URL to personal website or portfolio', type: 'string' },
  { key: 'current_company', description: 'Current or most recent employer/company name', type: 'string' },
  { key: 'current_title', description: 'Current or most recent job title / designation', type: 'string' },
  { key: 'years_experience', description: 'Total years of professional experience', type: 'number' },
  { key: 'current_ctc', description: 'Current annual compensation / CTC / salary', type: 'string' },
  { key: 'expected_ctc', description: 'Expected annual compensation / salary expectation', type: 'string' },
  { key: 'notice_period_days', description: 'Notice period duration in days', type: 'number' },
  { key: 'current_location', description: 'Current city or residence location', type: 'string' },
  { key: 'preferred_location', description: 'Preferred work city or relocation target', type: 'string' },
  { key: 'highest_education', description: 'Highest degree obtained (e.g. B.Tech, M.S., B.S.)', type: 'string' },
  { key: 'college', description: 'University, college, or institute name', type: 'string' },
  { key: 'graduation_year', description: 'Year of graduation (e.g. 2021)', type: 'number' },
  { key: 'cgpa', description: 'Grade point average (GPA) or CGPA or percentage', type: 'string' },
  { key: 'work_authorization_text', description: 'Work authorization status statement', type: 'string' },
  { key: 'requires_sponsorship', description: 'Whether candidate requires visa sponsorship (true/false)', type: 'boolean' },
  { key: 'willing_to_relocate', description: 'Whether candidate is willing to relocate (true/false)', type: 'boolean' },
  { key: 'skills_summary', description: 'Comma-separated list or summary of technical skills', type: 'string' },
  { key: 'short_bio', description: 'Short professional bio / summary description', type: 'string' },
  { key: 'cover_letter_default', description: 'Default cover letter text', type: 'string' },
];

const DEFAULT_KEY_DEF_MAP = new Map<string, ProfileKeyDef>(
  DEFAULT_PROFILE_KEY_DEFS.map((def) => [def.key, def])
);

export const ProfilePrimitiveSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
]);

export const ProfileValueSchema: z.ZodType<ProfileValue> = z.lazy(() =>
  z.union([
    ProfilePrimitiveSchema,
    z.array(ProfileValueSchema),
    z.record(z.string(), ProfileValueSchema),
  ])
);

export const ProfileFieldMetadataSchema = z.object({
  description: z.string().optional(),
  synonyms: z.array(z.string()).optional(),
  type: z.enum(['string', 'boolean', 'number', 'date', 'enum', 'array']).optional(),
  separator: z.string().optional(),
  itemTemplate: z.string().optional(),
});

export const ProfileMetadataSchema = z.record(z.string(), ProfileFieldMetadataSchema);

export const UserProfileSchema = z
  .record(z.string(), ProfileValueSchema)
  .superRefine((obj, ctx) => {
    const rawMeta = obj[PROFILE_META_KEY];
    if (rawMeta !== undefined) {
      const metaCheck = ProfileMetadataSchema.safeParse(rawMeta);
      if (!metaCheck.success) {
        for (const issue of metaCheck.error.issues) {
          ctx.addIssue({
            ...issue,
            path: [PROFILE_META_KEY, ...issue.path],
          });
        }
      }
    }
  });

export function isMetadataPath(keyPath: string): boolean {
  return (
    keyPath === PROFILE_META_KEY ||
    keyPath.startsWith(`${PROFILE_META_KEY}.`) ||
    keyPath.startsWith(`${PROFILE_META_KEY}[`)
  );
}

export function isPlainObject(value: unknown): value is Record<string, ProfileValue> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function extractProfileMetadata(
  profile: UserProfile
): Record<string, ProfileFieldMetadata> {
  const rawMeta = profile[PROFILE_META_KEY];
  if (!isPlainObject(rawMeta)) return {};

  const parsed = ProfileMetadataSchema.safeParse(rawMeta);
  if (parsed.success) {
    return parsed.data;
  }

  // Salvage individually valid entries if some are malformed
  const result: Record<string, ProfileFieldMetadata> = {};
  for (const [k, v] of Object.entries(rawMeta)) {
    const entry = ProfileFieldMetadataSchema.safeParse(v);
    if (entry.success) {
      result[k] = entry.data;
    }
  }
  return result;
}

export function toWildcardArrayPath(keyPath: string): string {
  return keyPath.replace(/\[\d+\]/g, '[]');
}

export function getMetadataForPath(
  metadata: Record<string, ProfileFieldMetadata>,
  keyPath: string
): ProfileFieldMetadata | undefined {
  const exact = metadata[keyPath];
  const wildcardPath = toWildcardArrayPath(keyPath);
  const wildcard = wildcardPath !== keyPath ? metadata[wildcardPath] : undefined;

  if (!exact && !wildcard) return undefined;
  if (!exact) return wildcard;
  if (!wildcard) return exact;

  const mergedSynonyms = Array.from(
    new Set([...(wildcard.synonyms || []), ...(exact.synonyms || [])])
  );

  return {
    description: exact.description ?? wildcard.description,
    type: exact.type ?? wildcard.type,
    separator: exact.separator ?? wildcard.separator,
    itemTemplate: exact.itemTemplate ?? wildcard.itemTemplate,
    synonyms: mergedSynonyms.length > 0 ? mergedSynonyms : undefined,
  };
}

export function parseProfilePath(path: string): Array<string | number> {
  const trimmed = path.trim();
  if (!trimmed) return [];

  const segments: Array<string | number> = [];
  const tokenRegex = /([^.[\]]+)|\[(\d+)\]/g;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(trimmed)) !== null) {
    if (match[1] !== undefined) {
      // Support dotted numeric index like projects.0.name
      if (/^\d+$/.test(match[1]) && segments.length > 0) {
        segments.push(Number(match[1]));
      } else {
        segments.push(match[1]);
      }
    } else if (match[2] !== undefined) {
      segments.push(Number(match[2]));
    }
  }

  return segments;
}

export function resolveProfilePath(
  profile: UserProfile,
  path: string
): ProfileValue | undefined {
  if (!path || isMetadataPath(path)) return undefined;

  if (Object.prototype.hasOwnProperty.call(profile, path)) {
    return profile[path];
  }

  const segments = parseProfilePath(path);
  if (segments.length === 0) return undefined;

  if (typeof segments[0] === 'string' && isMetadataPath(segments[0])) {
    return undefined;
  }

  let current: unknown = profile;
  for (const seg of segments) {
    if (current === null || current === undefined) return undefined;

    if (typeof seg === 'number') {
      if (!Array.isArray(current) || seg < 0 || seg >= current.length) {
        return undefined;
      }
      current = current[seg];
    } else {
      if (!isPlainObject(current) || !Object.prototype.hasOwnProperty.call(current, seg)) {
        return undefined;
      }
      current = current[seg];
    }
  }

  return current as ProfileValue | undefined;
}

export function isEmptyProfileValue(value: ProfileValue | undefined): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (typeof value === 'number' || typeof value === 'boolean') return false;
  if (Array.isArray(value)) {
    return value.every((item) => isEmptyProfileValue(item));
  }
  if (isPlainObject(value)) {
    return Object.values(value).every((v) => isEmptyProfileValue(v));
  }
  return true;
}

function isPrimitive(value: unknown): value is ProfilePrimitive {
  return (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  );
}

function renderObjectItemTemplate(
  itemTemplate: string,
  item: Record<string, ProfileValue>
): string {
  const rendered = itemTemplate.replace(/\{([a-zA-Z0-9_.[\]]+)\}/g, (_, key) => {
    const val = resolveProfilePath(item as UserProfile, key);
    if (val === undefined || val === null) return '';
    if (typeof val === 'object') return '';
    return String(val).trim();
  });

  return rendered
    .replace(/\s*,\s*,\s*/g, ', ')
    .replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatObjectMeaningfully(
  item: Record<string, ProfileValue>,
  itemTemplate?: string
): string {
  if (itemTemplate) {
    return renderObjectItemTemplate(itemTemplate, item);
  }

  const title =
    (typeof item.title === 'string' && item.title.trim()) ||
    (typeof item.name === 'string' && item.name.trim()) ||
    '';
  const role = typeof item.role === 'string' && item.role.trim() ? item.role.trim() : '';
  const summary =
    (typeof item.summary === 'string' && item.summary.trim()) ||
    (typeof item.description === 'string' && item.description.trim()) ||
    '';

  const headerParts = [title, role].filter(Boolean).join(' — ');
  if (headerParts && summary) return `${headerParts}: ${summary}`;
  if (headerParts) return headerParts;
  if (summary) return summary;
  return '';
}

/**
 * Formats a resolved profile value into a fillable primitive or null.
 * - Primitives pass through (empty strings become null).
 * - Arrays of primitives join with readable bullet points for textareas or configurable separator.
 * - Arrays of objects NEVER serialize to JSON; they use explicit itemTemplate or meaningful fields.
 */
export function formatProfileValue(
  value: ProfileValue | undefined,
  keyPath?: string,
  profile?: UserProfile,
  kind?: FieldKind
): string | number | boolean | null {
  if (value === undefined || value === null) return null;

  if (typeof value === 'string') {
    return value.trim() === '' ? null : value;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  const metadata = profile ? extractProfileMetadata(profile) : {};
  const meta = keyPath ? getMetadataForPath(metadata, keyPath) : undefined;

  if (Array.isArray(value)) {
    const nonEmptyItems = value.filter((item) => !isEmptyProfileValue(item));
    if (nonEmptyItems.length === 0) return null;

    const allPrimitives = nonEmptyItems.every((item) => isPrimitive(item));
    if (allPrimitives) {
      const strings = nonEmptyItems
        .map((item) => String(item).trim())
        .filter((s) => s.length > 0);
      if (strings.length === 0) return null;

      if (meta?.separator !== undefined) {
        return strings.join(meta.separator);
      }

      if (kind === undefined || kind === 'textarea' || kind === 'richtext') {
        return strings.map((s) => `• ${s}`).join('\n');
      }

      return strings.join(', ');
    }

    const objectLines = nonEmptyItems
      .map((item) => {
        if (isPlainObject(item)) {
          return formatObjectMeaningfully(item, meta?.itemTemplate);
        }
        if (isPrimitive(item)) {
          return String(item).trim();
        }
        return '';
      })
      .filter((line) => line.length > 0);

    if (objectLines.length === 0) return null;

    if (meta?.separator !== undefined) {
      return objectLines.join(meta.separator);
    }

    if (kind === undefined || kind === 'textarea' || kind === 'richtext') {
      return objectLines.map((line) => `• ${line}`).join('\n');
    }

    return objectLines.join('; ');
  }

  if (isPlainObject(value)) {
    const formatted = formatObjectMeaningfully(value, meta?.itemTemplate);
    return formatted || null;
  }

  return null;
}

export function computeProfileFields(profile: UserProfile): UserProfile {
  const result: UserProfile = { ...profile };

  // Compute full_name if absent or empty
  if (!result.full_name || String(result.full_name).trim() === '') {
    const parts = [result.first_name, result.middle_name, result.last_name]
      .filter((p) => typeof p === 'string' && p.trim() !== '')
      .map((p) => String(p).trim());
    if (parts.length > 0) {
      result.full_name = parts.join(' ');
    }
  }

  // Compute full_address if absent or empty
  if (!result.full_address || String(result.full_address).trim() === '') {
    let addressParts: Array<ProfileValue | undefined> = [];
    if (result.address_line1) {
      addressParts = [
        result.address_line1,
        result.city,
        result.state,
        result.pincode,
        result.country,
      ];
    } else {
      addressParts = [
        result.house_no,
        result.street,
        result.locality,
        result.city,
        result.district,
        result.state,
        result.pincode,
        result.country,
      ];
    }
    const filtered = addressParts
      .filter((p) => (typeof p === 'string' || typeof p === 'number') && String(p).trim() !== '')
      .map((p) => String(p).trim());
    if (filtered.length > 0) {
      result.full_address = filtered.join(', ');
    }
  }

  return result;
}

interface FlattenedProfileEntry {
  key: string;
  value: ProfileValue;
  isArrayCombined?: boolean;
}

function flattenProfileEntries(
  profile: UserProfile,
  metadata: Record<string, ProfileFieldMetadata>
): FlattenedProfileEntry[] {
  const entries: FlattenedProfileEntry[] = [];

  function walk(node: ProfileValue, currentPath: string): void {
    if (isEmptyProfileValue(node)) return;

    if (isPrimitive(node)) {
      entries.push({ key: currentPath, value: node });
      return;
    }

    if (Array.isArray(node)) {
      const nonEmptyItems = node.filter((item) => !isEmptyProfileValue(item));
      if (nonEmptyItems.length === 0) return;

      const allPrimitives = nonEmptyItems.every((item) => isPrimitive(item));
      const meta = getMetadataForPath(metadata, currentPath);

      if (allPrimitives) {
        entries.push({ key: currentPath, value: node, isArrayCombined: true });
      } else if (meta?.itemTemplate || meta?.description) {
        entries.push({ key: currentPath, value: node, isArrayCombined: true });
      }

      for (let i = 0; i < node.length; i++) {
        const item = node[i];
        if (item !== undefined && !isEmptyProfileValue(item)) {
          walk(item, `${currentPath}[${i}]`);
        }
      }
      return;
    }

    if (isPlainObject(node)) {
      for (const [childKey, childVal] of Object.entries(node)) {
        const nextPath = currentPath ? `${currentPath}.${childKey}` : childKey;
        if (isMetadataPath(nextPath)) continue;
        walk(childVal, nextPath);
      }
    }
  }

  for (const [topKey, topVal] of Object.entries(profile)) {
    if (topVal === undefined || isMetadataPath(topKey)) continue;
    walk(topVal, topKey);
  }

  return entries;
}

export function getAvailableProfileKeys(profile: UserProfile): Set<string> {
  const normalized = computeProfileFields(profile);
  const metadata = extractProfileMetadata(normalized);
  const entries = flattenProfileEntries(normalized, metadata);
  return new Set(entries.map((e) => e.key));
}

function inferValueType(value: ProfileValue, isArrayCombined?: boolean): ProfileKeyType {
  if (isArrayCombined || Array.isArray(value)) return 'array';
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return 'date';
  return 'string';
}

function inferDescription(keyPath: string, isArrayCombined?: boolean): string {
  const readable = keyPath
    .replace(/\[(\d+)\]/g, (_, idx) => ` ${Number(idx) + 1}`)
    .replace(/[._]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (isArrayCombined) {
    return `List of ${readable}`;
  }
  return `Profile field: ${readable}`;
}

export function getProfileKeyDefs(profile: UserProfile): ProfileKeyDef[] {
  const normalized = computeProfileFields(profile);
  const metadata = extractProfileMetadata(normalized);
  const entries = flattenProfileEntries(normalized, metadata);

  const defs: ProfileKeyDef[] = [];
  const seen = new Set<string>();

  for (const entry of entries) {
    if (seen.has(entry.key) || isMetadataPath(entry.key)) continue;
    seen.add(entry.key);

    const builtin = DEFAULT_KEY_DEF_MAP.get(entry.key);
    const meta = getMetadataForPath(metadata, entry.key);

    const description =
      meta?.description ??
      builtin?.description ??
      inferDescription(entry.key, entry.isArrayCombined);

    const type =
      meta?.type ??
      builtin?.type ??
      inferValueType(entry.value, entry.isArrayCombined);

    const def: ProfileKeyDef = {
      key: entry.key,
      description,
      type,
    };
    if (builtin?.computed) {
      def.computed = true;
    }
    defs.push(def);
  }

  return defs;
}
