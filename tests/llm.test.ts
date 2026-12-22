import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { Server } from 'node:http';
import { createMockLlmServer } from '../testbed/mock-llm.mjs';
import {
  extractJsonFromText,
  requestLlmMappings,
  resolveChatCompletionsUrl,
} from '../src/background/llm';
import type { FieldDescriptor, ProfileKeyDef } from '../src/shared/types';
import { getProfileKeyDefs } from '../src/shared/profile';
import fakeProfile from '../testbed/profile.fake.json';

describe('LLM Layer and OpenAI-compatible client', () => {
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

  it('resolves chat completions url with or without trailing slash', () => {
    expect(resolveChatCompletionsUrl('https://api.openai.com/v1')).toBe(
      'https://api.openai.com/v1/chat/completions'
    );
    expect(
      resolveChatCompletionsUrl('https://generativelanguage.googleapis.com/v1beta/openai/')
    ).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
    expect(resolveChatCompletionsUrl('http://localhost:8000/chat/completions')).toBe(
      'http://localhost:8000/chat/completions'
    );
  });

  it('extracts JSON from plain text and markdown fences', () => {
    expect(extractJsonFromText('{"mappings": []}')).toEqual({ mappings: [] });
    expect(
      extractJsonFromText('Here is the json:\n```json\n{"mappings": [{"field_id":"1"}]}\n```')
    ).toEqual({ mappings: [{ field_id: '1' }] });
  });

  it('fetches mappings from mock LLM server and filters invalid ones', async () => {
    const profileDefs: ProfileKeyDef[] = getProfileKeyDefs(fakeProfile);

    const fields: FieldDescriptor[] = [
      { id: 'f1', kind: 'text', label: 'Candidate Full Name' },
      { id: 'f2', kind: 'email', label: 'Email' },
      { id: 'f3', kind: 'textarea', label: 'Combined Address' },
      { id: 'f4', kind: 'text', label: 'Low confidence field' }, // will return 0.3
      { id: 'f5', kind: 'text', label: 'Hallucinated key' }, // will return non_existent_key_xyz
    ];

    const mappings = await requestLlmMappings(
      mockBaseUrl,
      'mock-model',
      'mock-api-key',
      'careers.example.com',
      profileDefs,
      fields
    );

    // f1 (full_name) and f2 (email) and f3 (template) should be accepted
    expect(mappings.some((m) => m.field_id === 'f1' && m.key === 'full_name')).toBe(true);
    expect(mappings.some((m) => m.field_id === 'f2' && m.key === 'email')).toBe(true);
    expect(mappings.some((m) => m.field_id === 'f3' && m.template)).toBe(true);

    // f4 (confidence 0.3 < 0.5) must be dropped
    expect(mappings.some((m) => m.field_id === 'f4')).toBe(false);

    // f5 (hallucinated key) must be dropped
    expect(mappings.some((m) => m.field_id === 'f5')).toBe(false);
  });

  it('drops arbitrary nested or metadata paths not present in available profileKeyDefs', async () => {
    const profileDefs = getProfileKeyDefs({
      full_name: 'Ada',
      projects: [{ name: 'Engine' }],
      _meta: { 'projects[].name': { description: 'Project name' } },
    });

    const mockFetch = async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  mappings: [
                    { field_id: 'f1', key: 'projects[0].name', confidence: 0.9 },
                    { field_id: 'f2', key: 'projects[3].name', confidence: 0.95 }, // missing index
                    { field_id: 'f3', key: '_meta.projects[].name', confidence: 0.95 }, // metadata
                    { field_id: 'f4', key: 'links.github', confidence: 0.95 }, // absent from profile
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    const mappings = await requestLlmMappings(
      'https://mock.local',
      'mock-model',
      'mock-key',
      'example.com',
      profileDefs,
      [
        { id: 'f1', kind: 'text', label: 'Project 1 Name' },
        { id: 'f2', kind: 'text', label: 'Project 4 Name' },
        { id: 'f3', kind: 'text', label: 'Meta' },
        { id: 'f4', kind: 'url', label: 'GitHub' },
      ],
      mockFetch as typeof fetch
    );

    expect(mappings).toEqual([{ field_id: 'f1', key: 'projects[0].name', confidence: 0.9 }]);
  });

  it('fails quietly on connection error or 404', async () => {
    const profileDefs = getProfileKeyDefs(fakeProfile);
    const fields: FieldDescriptor[] = [{ id: 'f1', kind: 'text', label: 'Candidate Name' }];

    // Non-existent server port
    const result = await requestLlmMappings(
      'http://127.0.0.1:54321',
      'mock-model',
      'mock-api-key',
      'test.com',
      profileDefs,
      fields
    );
    expect(result).toEqual([]);
  });

  it.skipIf(!process.env.LLM_API_KEY)(
    'real LLM smoke test when LLM_API_KEY is configured',
    async () => {
      const apiKey = process.env.LLM_API_KEY!;
      const baseUrl =
        process.env.LLM_BASE_URL ||
        'https://generativelanguage.googleapis.com/v1beta/openai/';
      const model = process.env.LLM_MODEL || 'gemini-1.5-flash';

      const profileDefs = getProfileKeyDefs(fakeProfile);
      const fields: FieldDescriptor[] = [
        { id: 'f1', kind: 'text', label: 'Applicant Legal Name' },
        { id: 'f2', kind: 'text', label: 'Permanent Residential Address' },
      ];

      const mappings = await requestLlmMappings(
        baseUrl,
        model,
        apiKey,
        'example.com',
        profileDefs,
        fields
      );
      expect(Array.isArray(mappings)).toBe(true);
      expect(mappings.length).toBeGreaterThan(0);
    }
  );
});
