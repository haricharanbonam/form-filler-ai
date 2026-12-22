import { z } from 'zod';
import type { FieldDescriptor, Mapping, ProfileKeyDef } from '../shared/types';
import { buildLlmPayload } from '../shared/payload';
import { validateTemplatePlaceholders } from '../shared/template';
import { isMetadataPath } from '../shared/profile';

const LlmMappingItemSchema = z.object({
  field_id: z.string(),
  key: z.string().nullable().optional(),
  template: z.string().optional(),
  confidence: z.number().default(1.0),
});

const LlmResponsePayloadSchema = z.object({
  mappings: z.array(LlmMappingItemSchema),
});

export function resolveChatCompletionsUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim();
  if (trimmed.endsWith('/chat/completions')) {
    return trimmed;
  }
  if (trimmed.endsWith('/')) {
    return `${trimmed}chat/completions`;
  }
  return `${trimmed}/chat/completions`;
}

export function extractJsonFromText(text: string): unknown {
  const trimmed = text.trim();
  // 1. Direct JSON parse
  try {
    return JSON.parse(trimmed);
  } catch {
    // Continue
  }

  // 2. Extract from ```json ... ``` code blocks
  const codeBlockMatch = /```(?:json)?\s*([\s\S]*?)\s*```/i.exec(trimmed);
  if (codeBlockMatch && codeBlockMatch[1]) {
    try {
      return JSON.parse(codeBlockMatch[1]);
    } catch {
      // Continue
    }
  }

  // 3. Extract between first '{' and last '}'
  const startIdx = trimmed.indexOf('{');
  const endIdx = trimmed.lastIndexOf('}');
  if (startIdx !== -1 && endIdx > startIdx) {
    const candidate = trimmed.substring(startIdx, endIdx + 1);
    try {
      return JSON.parse(candidate);
    } catch {
      // Continue
    }
  }

  throw new Error(`Failed to extract valid JSON from LLM response text: ${trimmed.slice(0, 100)}...`);
}

export async function requestLlmMappings(
  baseUrl: string,
  model: string,
  apiKey: string,
  hostname: string,
  profileKeyDefs: ProfileKeyDef[],
  unresolvedFields: FieldDescriptor[],
  fetchFn: typeof fetch = fetch
): Promise<Mapping[]> {
  if (unresolvedFields.length === 0) return [];

  const { systemPrompt, serializedUserPayload } = buildLlmPayload(
    hostname,
    profileKeyDefs,
    unresolvedFields
  );

  const endpointUrl = resolveChatCompletionsUrl(baseUrl);
  const availableKeys = new Set(
    profileKeyDefs.map((k) => k.key).filter((key) => !isMetadataPath(key))
  );

  async function executeCall(useResponseFormat = true): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000); // 20s timeout

    const bodyObj: Record<string, unknown> = {
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: serializedUserPayload },
      ],
      temperature: 0.1,
    };
    if (useResponseFormat) {
      bodyObj.response_format = { type: 'json_object' };
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (apiKey) {
        headers['Authorization'] = `Bearer ${apiKey}`;
      }

      const res = await fetchFn(endpointUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyObj),
        signal: controller.signal,
      });
      return res;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  let response: Response | null = null;
  let attempts = 0;

  // Max 2 attempts (1 initial + 1 retry)
  while (attempts < 2) {
    attempts++;
    try {
      response = await executeCall(true);
      if (response.ok) {
        break;
      }
      // If 400 Bad Request regarding response_format, retry immediately without response_format
      if (response.status === 400) {
        const errorText = await response.text();
        if (/response_format/i.test(errorText)) {
          response = await executeCall(false);
          if (response.ok) break;
        }
      }
      // If server error 5xx, retry once
      if (response.status >= 500 && attempts < 2) {
        continue;
      }
      // Other error: break and fail quietly
      break;
    } catch {
      if (attempts >= 2) break;
      // Network error: wait 500ms and retry once
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  if (!response || !response.ok) {
    // Fail quietly per PLAN: the extension must still work with the dictionary alone
    return [];
  }

  try {
    const data = (await response.json()) as any;
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return [];

    const extracted = extractJsonFromText(content);
    const parsed = LlmResponsePayloadSchema.safeParse(extracted);
    if (!parsed.success) {
      return [];
    }

    // Validate mappings according to PLAN rules:
    // 1. Drop confidence < 0.5
    // 2. Drop key not in profile (unless key is null)
    // 3. Drop template if placeholders not in profile
    const validMappings: Mapping[] = [];
    for (const m of parsed.data.mappings) {
      if (m.confidence < 0.5) continue;

      if (m.template) {
        if (!validateTemplatePlaceholders(m.template, availableKeys)) {
          continue;
        }
        validMappings.push({
          field_id: m.field_id,
          key: m.key || null,
          template: m.template,
          confidence: m.confidence,
        });
      } else if (m.key) {
        if (isMetadataPath(m.key) || !availableKeys.has(m.key)) {
          continue; // Hallucinated or metadata key dropped
        }
        validMappings.push({
          field_id: m.field_id,
          key: m.key,
          confidence: m.confidence,
        });
      } else {
        // key === null (negative result)
        validMappings.push({
          field_id: m.field_id,
          key: null,
          confidence: m.confidence,
        });
      }
    }

    return validMappings;
  } catch {
    return [];
  }
}
