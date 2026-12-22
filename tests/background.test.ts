import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { Server } from 'node:http';
import { createMockLlmServer } from '../testbed/mock-llm.mjs';
import { handleResolveFields, handleTestLlmConnection } from '../src/background/index';
import { SETTINGS_STORAGE_KEY } from '../src/shared/options';
import type { StorageAreaLike } from '../src/shared/cache';
import type { FieldDescriptor, ProfileKeyDef } from '../src/shared/types';
import fakeProfile from '../testbed/profile.fake.json';
import { getProfileKeyDefs } from '../src/shared/profile';

class MockStorage implements StorageAreaLike {
  public data: Record<string, any> = {};

  async get(keys: any): Promise<Record<string, any>> {
    if (keys === null) return { ...this.data };
    if (typeof keys === 'string') {
      return keys in this.data ? { [keys]: this.data[keys] } : {};
    }
    if (Array.isArray(keys)) {
      const res: Record<string, any> = {};
      for (const k of keys) {
        if (k in this.data) res[k] = this.data[k];
      }
      return res;
    }
    return {};
  }

  async set(items: Record<string, any>): Promise<void> {
    Object.assign(this.data, items);
  }

  async remove(keys: string | string[]): Promise<void> {
    const list = Array.isArray(keys) ? keys : [keys];
    for (const k of list) {
      delete this.data[k];
    }
  }
}

describe('Background worker field resolution & testing', () => {
  let server: Server;
  let serverPort = 0;
  let mockBaseUrl = '';

  beforeAll(async () => {
    server = createMockLlmServer();
    await new Promise<void>((resolve) => {
      server.listen(0, () => {
        const addr = server.address();
        if (typeof addr === 'object' && addr !== null) {
          serverPort = addr.port;
          mockBaseUrl = `http://127.0.0.1:${serverPort}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('resolves fields via LLM and caches the results', async () => {
    const storage = new MockStorage();
    await storage.set({
      [SETTINGS_STORAGE_KEY]: {
        llmBaseUrl: mockBaseUrl,
        llmModel: 'test-model',
        llmApiKey: 'valid-test-key',
        enabled: true,
        siteOverrides: {},
      },
    });

    const profileDefs: ProfileKeyDef[] = getProfileKeyDefs(fakeProfile);
    const unresolved: FieldDescriptor[] = [
      { id: 'f101', kind: 'text', label: 'Candidate Full Name' },
    ];

    // First call: cache miss, calls mock LLM
    const res1 = await handleResolveFields(
      { site: 'test.com', unresolvedFields: unresolved, profileKeyDefs: profileDefs },
      storage
    );
    expect(res1.mappings.length).toBe(1);
    expect(res1.mappings[0]?.key).toBe('full_name');

    // Second call with different field ID but same label signature: hits cache
    const unresolved2: FieldDescriptor[] = [
      { id: 'f202', kind: 'text', label: 'Candidate Full Name' },
    ];
    const res2 = await handleResolveFields(
      { site: 'test.com', unresolvedFields: unresolved2, profileKeyDefs: profileDefs },
      storage
    );
    expect(res2.mappings.length).toBe(1);
    expect(res2.mappings[0]?.field_id).toBe('f202');
    expect(res2.mappings[0]?.key).toBe('full_name');
  });

  it('tests LLM connection successfully', async () => {
    const res = await handleTestLlmConnection({
      baseUrl: mockBaseUrl,
      model: 'test-model',
      apiKey: 'valid-test-key',
    });
    expect(res.success).toBe(true);
  });

  it('ignores stale cached mappings whose key no longer exists in profileKeyDefs', async () => {
    const storage = new MockStorage();
    await storage.set({
      [SETTINGS_STORAGE_KEY]: {
        llmBaseUrl: mockBaseUrl,
        llmModel: 'test-model',
        llmApiKey: '',
        enabled: true,
        siteOverrides: {},
      },
    });

    const field: FieldDescriptor = { id: 'f1', kind: 'text', label: 'Project 2 Name' };
    const { setCachedMapping } = await import('../src/shared/cache');
    await setCachedMapping(storage, 'test.com', field, {
      field_id: 'f1',
      key: 'projects[1].name',
      confidence: 0.95,
    });

    // Profile only has projects[0], NOT projects[1]
    const profileDefs = getProfileKeyDefs({
      projects: [{ name: 'Only Project' }],
    });

    const res = await handleResolveFields(
      { site: 'test.com', unresolvedFields: [field], profileKeyDefs: profileDefs },
      storage
    );
    expect(res.mappings).toEqual([]);
  });
});
