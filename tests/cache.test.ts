import { describe, it, expect } from 'vitest';
import {
  getCachedMapping,
  setCachedMapping,
  clearAllCachedMappings,
  getFieldCacheKey,
  type StorageAreaLike,
} from '../src/shared/cache';
import type { FieldDescriptor, Mapping } from '../src/shared/types';

class MockStorage implements StorageAreaLike {
  public data: Record<string, unknown> = {};

  async get(keys: string | string[] | Record<string, unknown> | null): Promise<Record<string, unknown>> {
    if (keys === null) {
      return { ...this.data };
    }
    if (typeof keys === 'string') {
      return keys in this.data ? { [keys]: this.data[keys] } : {};
    }
    if (Array.isArray(keys)) {
      const res: Record<string, unknown> = {};
      for (const k of keys) {
        if (k in this.data) res[k] = this.data[k];
      }
      return res;
    }
    return {};
  }

  async set(items: Record<string, unknown>): Promise<void> {
    Object.assign(this.data, items);
  }

  async remove(keys: string | string[]): Promise<void> {
    const list = Array.isArray(keys) ? keys : [keys];
    for (const k of list) {
      delete this.data[k];
    }
  }
}

describe('Field mapping cache', () => {
  const field: FieldDescriptor = {
    id: 'f_test',
    kind: 'text',
    label: 'Candidate Full Legal Name',
    name: 'full_name',
  };

  it('generates consistent cache keys for same hostname and field signature', () => {
    const k1 = getFieldCacheKey('boards.greenhouse.io', field);
    const k2 = getFieldCacheKey('boards.greenhouse.io', { ...field, id: 'different_id' });
    expect(k1).toBe(k2);
  });

  it('sets and gets cached mapping', async () => {
    const storage = new MockStorage();
    const mapping: Mapping = {
      field_id: field.id,
      key: 'full_name',
      confidence: 0.95,
    };

    await setCachedMapping(storage, 'example.com', field, mapping);
    const retrieved = await getCachedMapping(storage, 'example.com', field);

    expect(retrieved).not.toBeNull();
    expect(retrieved?.key).toBe('full_name');
    expect(retrieved?.confidence).toBe(0.95);
  });

  it('expires mapping when TTL passes', async () => {
    const storage = new MockStorage();
    const mapping: Mapping = {
      field_id: field.id,
      key: 'full_name',
      confidence: 0.9,
    };

    // TTL = -100ms (already expired)
    await setCachedMapping(storage, 'example.com', field, mapping, -100);
    const retrieved = await getCachedMapping(storage, 'example.com', field);
    expect(retrieved).toBeNull();
  });

  it('clears all cached mappings', async () => {
    const storage = new MockStorage();
    await setCachedMapping(storage, 'example.com', field, {
      field_id: '1',
      key: 'email',
      confidence: 1,
    });
    await setCachedMapping(storage, 'test.com', field, {
      field_id: '2',
      key: null,
      confidence: 0.8,
    });

    await clearAllCachedMappings(storage);
    expect(await getCachedMapping(storage, 'example.com', field)).toBeNull();
    expect(await getCachedMapping(storage, 'test.com', field)).toBeNull();
  });
});
