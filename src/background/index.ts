import { browser } from 'wxt/browser';
import {
  getCachedMapping,
  setCachedMapping,
  clearAllCachedMappings,
  type StorageAreaLike,
} from '../shared/cache';
import { requestLlmMappings } from './llm';
import { DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY } from '../shared/options';
import { isMetadataPath } from '../shared/profile';
import { validateTemplatePlaceholders } from '../shared/template';
import type {
  ExtensionSettings,
  FieldDescriptor,
  Mapping,
  ProfileKeyDef,
} from '../shared/types';

export function getChromeStorageLocal(): StorageAreaLike {
  return {
    async get(keys) {
      if (typeof browser !== 'undefined' && browser.storage?.local) {
        return browser.storage.local.get(keys as any);
      }
      return {};
    },
    async set(items) {
      if (typeof browser !== 'undefined' && browser.storage?.local) {
        await browser.storage.local.set(items);
      }
    },
    async remove(keys) {
      if (typeof browser !== 'undefined' && browser.storage?.local) {
        await browser.storage.local.remove(keys);
      }
    },
  };
}

export async function handleResolveFields(
  payload: {
    site: string;
    unresolvedFields: FieldDescriptor[];
    profileKeyDefs: ProfileKeyDef[];
  },
  storage: StorageAreaLike = getChromeStorageLocal()
): Promise<{ mappings: Mapping[] }> {
  const { site, unresolvedFields, profileKeyDefs } = payload;
  if (!unresolvedFields || unresolvedFields.length === 0) {
    return { mappings: [] };
  }

  const availableKeys = new Set(
    profileKeyDefs.map((k) => k.key).filter((key) => !isMetadataPath(key))
  );
  const resultMappings: Mapping[] = [];
  const cacheMisses: FieldDescriptor[] = [];

  // 1. Check cache for each unresolved field
  for (const field of unresolvedFields) {
    const cached = await getCachedMapping(storage, site, field);
    if (cached) {
      const isValidCached =
        (cached.key === null && !cached.template) ||
        (cached.template !== undefined && validateTemplatePlaceholders(cached.template, availableKeys)) ||
        (cached.key !== null && !isMetadataPath(cached.key) && availableKeys.has(cached.key));

      if (isValidCached) {
        resultMappings.push({
          ...cached,
          field_id: field.id, // ensure ID matches current page element
        });
        continue;
      }
    }
    cacheMisses.push(field);
  }

  if (cacheMisses.length === 0) {
    return { mappings: resultMappings };
  }

  // 2. Load settings (API key stays strictly in background)
  const settingsData = await storage.get(SETTINGS_STORAGE_KEY);
  const settings: ExtensionSettings = {
    ...DEFAULT_SETTINGS,
    ...(settingsData[SETTINGS_STORAGE_KEY] as ExtensionSettings | undefined),
  };

  // If globally disabled or disabled for this site, return what we have
  if (!settings.enabled || settings.siteOverrides[site] === false) {
    return { mappings: resultMappings };
  }

  // If no API key configured, return without calling LLM
  if (!settings.llmApiKey || settings.llmApiKey.trim() === '') {
    return { mappings: resultMappings };
  }

  // 3. Request mappings from LLM endpoint
  const llmMappings = await requestLlmMappings(
    settings.llmBaseUrl,
    settings.llmModel,
    settings.llmApiKey,
    site,
    profileKeyDefs,
    cacheMisses
  );

  // 4. Cache newly resolved mappings
  const fieldMap = new Map(cacheMisses.map((f) => [f.id, f]));
  for (const m of llmMappings) {
    resultMappings.push(m);
    const field = fieldMap.get(m.field_id);
    if (field) {
      await setCachedMapping(storage, site, field, m);
    }
  }

  return { mappings: resultMappings };
}

export async function handleTestLlmConnection(
  params: {
    baseUrl: string;
    model: string;
    apiKey: string;
  }
): Promise<{ success: boolean; message: string }> {
  try {
    const testField: FieldDescriptor = {
      id: 'test_connection_field',
      kind: 'text',
      label: 'Full Name',
    };
    const testKey: ProfileKeyDef = {
      key: 'full_name',
      description: 'Candidate full name',
      type: 'string',
    };

    const mappings = await requestLlmMappings(
      params.baseUrl,
      params.model,
      params.apiKey,
      'test-connection.local',
      [testKey],
      [testField]
    );

    if (mappings.length > 0) {
      return { success: true, message: 'Connection successful and mapping verified!' };
    }
    return { success: true, message: 'Connection succeeded, but no mapping returned.' };
  } catch (err: any) {
    return { success: false, message: err?.message || String(err) };
  }
}

export function initBackgroundWorker(): void {
  if (typeof browser === 'undefined' || !browser.runtime?.onMessage) {
    return;
  }

  browser.runtime.onMessage.addListener((message: any, _sender: any, sendResponse: (res?: any) => void) => {
    if (!message || typeof message !== 'object') return false;

    if (message.action === 'RESOLVE_FIELDS') {
      handleResolveFields(message.data)
        .then((res) => sendResponse(res))
        .catch((err) => sendResponse({ error: String(err), mappings: [] }));
      return true; // async sendResponse
    }

    if (message.action === 'TEST_LLM_CONNECTION') {
      handleTestLlmConnection(message.data)
        .then((res) => sendResponse(res))
        .catch((err) => sendResponse({ success: false, message: String(err) }));
      return true;
    }

    if (message.action === 'CLEAR_CACHE') {
      clearAllCachedMappings(getChromeStorageLocal())
        .then(() => sendResponse({ success: true }))
        .catch((err) => sendResponse({ success: false, error: String(err) }));
      return true;
    }

    return false;
  });
}
