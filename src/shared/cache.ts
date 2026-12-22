import type { CacheEntry, FieldDescriptor, Mapping } from './types';

export const CACHE_PREFIX = 'formfill_cache:';
export const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface StorageAreaLike {
  get(keys: string | string[] | Record<string, unknown> | null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
}

/**
 * Deterministic hash function (djb2) to produce compact string hashes.
 */
export function hashString(str: string): string {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash + str.charCodeAt(i)) | 0;
  }
  return (hash >>> 0).toString(16);
}

export function getFieldSignature(field: FieldDescriptor): string {
  const optionsKey = field.options ? field.options.slice().sort().join('|') : '';
  const parts = [
    field.label.toLowerCase().trim(),
    field.kind,
    field.name?.toLowerCase().trim() || '',
    field.inputType?.toLowerCase().trim() || '',
    optionsKey.toLowerCase(),
  ];
  if (field.groupIndex !== undefined) {
    parts.push(`group:${field.groupIndex}`);
  }
  return parts.join(':::');
}

export function getFieldCacheKey(hostname: string, field: FieldDescriptor): string {
  const sig = getFieldSignature(field);
  return `${CACHE_PREFIX}${hostname}::${hashString(sig)}`;
}

export async function getCachedMapping(
  storage: StorageAreaLike,
  hostname: string,
  field: FieldDescriptor
): Promise<Mapping | null> {
  const cacheKey = getFieldCacheKey(hostname, field);
  const data = await storage.get(cacheKey);
  const entry = data[cacheKey] as CacheEntry | undefined;

  if (!entry) return null;

  if (Date.now() > entry.expiresAt) {
    // Expired
    await storage.remove(cacheKey);
    return null;
  }

  return entry.mapping;
}

export async function setCachedMapping(
  storage: StorageAreaLike,
  hostname: string,
  field: FieldDescriptor,
  mapping: Mapping,
  ttlMs = CACHE_TTL_MS
): Promise<void> {
  const cacheKey = getFieldCacheKey(hostname, field);
  const now = Date.now();
  const entry: CacheEntry = {
    mapping: {
      field_id: field.id,
      key: mapping.key,
      template: mapping.template,
      confidence: mapping.confidence,
    },
    timestamp: now,
    expiresAt: now + ttlMs,
  };

  await storage.set({ [cacheKey]: entry });
}

export async function clearAllCachedMappings(storage: StorageAreaLike): Promise<void> {
  const all = await storage.get(null);
  const keysToRemove = Object.keys(all).filter((k) => k.startsWith(CACHE_PREFIX));
  if (keysToRemove.length > 0) {
    await storage.remove(keysToRemove);
  }
}
