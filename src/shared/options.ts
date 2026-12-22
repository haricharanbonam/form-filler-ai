import { z } from 'zod';
import type { ExtensionSettings } from './types';

export const ExtensionSettingsSchema = z.object({
  llmBaseUrl: z.string().default('https://generativelanguage.googleapis.com/v1beta/openai/'),
  llmModel: z.string().default('gemini-3.5-flash-lite'),
  llmApiKey: z.string().default(''),
  enabled: z.boolean().default(true),
  siteOverrides: z.record(z.string(), z.boolean()).default({}),
  debugMode: z.boolean().default(false),
  dateFormat: z.enum(['ISO', 'DMY', 'MDY']).default('ISO'),
});

export const DEFAULT_SETTINGS: ExtensionSettings = {
  llmBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/',
  llmModel: 'gemini-3.5-flash-lite',
  llmApiKey: '',
  enabled: true,
  siteOverrides: {},
  debugMode: false,
  dateFormat: 'ISO',
};

export const SETTINGS_STORAGE_KEY = 'formfill_settings';
export const PROFILE_STORAGE_KEY = 'formfill_profile';
