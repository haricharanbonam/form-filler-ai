import { browser } from 'wxt/browser';
import {
  DEFAULT_SETTINGS,
  PROFILE_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
} from '../../src/shared/options';
import { UserProfileSchema } from '../../src/shared/profile';
import type { ExtensionSettings, UserProfile } from '../../src/shared/types';
import sampleProfile from '../../testbed/profile.fake.json';

const profileJsonEl = document.getElementById('profile-json') as HTMLTextAreaElement;
const btnSaveProfile = document.getElementById('btn-save-profile') as HTMLButtonElement;
const btnLoadSample = document.getElementById('btn-load-sample') as HTMLButtonElement;
const profileStatusEl = document.getElementById('profile-status') as HTMLDivElement;

const llmBaseUrlEl = document.getElementById('llm-base-url') as HTMLInputElement;
const llmModelEl = document.getElementById('llm-model') as HTMLInputElement;
const llmApiKeyEl = document.getElementById('llm-api-key') as HTMLInputElement;
const dateFormatEl = document.getElementById('date-format') as HTMLSelectElement;
const btnSaveSettings = document.getElementById('btn-save-settings') as HTMLButtonElement;
const btnTestLlm = document.getElementById('btn-test-llm') as HTMLButtonElement;
const settingsStatusEl = document.getElementById('settings-status') as HTMLDivElement;

const btnClearCache = document.getElementById('btn-clear-cache') as HTMLButtonElement;
const cacheStatusEl = document.getElementById('cache-status') as HTMLDivElement;

const debugModeEl = document.getElementById('debug-mode') as HTMLInputElement;

function showStatus(el: HTMLElement, message: string, isError = false): void {
  el.textContent = message;
  el.className = `status-msg ${isError ? 'error' : 'success'}`;
  setTimeout(() => {
    el.className = 'status-msg';
    el.textContent = '';
  }, 5000);
}

async function loadData(): Promise<void> {
  const stored = await browser.storage.local.get([SETTINGS_STORAGE_KEY, PROFILE_STORAGE_KEY]);
  const settings: ExtensionSettings = {
    ...DEFAULT_SETTINGS,
    ...(stored[SETTINGS_STORAGE_KEY] as ExtensionSettings | undefined),
  };
  const profile: UserProfile = (stored[PROFILE_STORAGE_KEY] as UserProfile | undefined) || {};

  // Populate profile
  if (Object.keys(profile).length > 0) {
    profileJsonEl.value = JSON.stringify(profile, null, 2);
  } else {
    profileJsonEl.value = JSON.stringify(sampleProfile, null, 2);
  }

  // Populate settings
  llmBaseUrlEl.value = settings.llmBaseUrl;
  llmModelEl.value = settings.llmModel;
  llmApiKeyEl.value = settings.llmApiKey;
  dateFormatEl.value = settings.dateFormat;
  debugModeEl.checked = settings.debugMode;
}

btnSaveProfile.addEventListener('click', async () => {
  try {
    const parsed = JSON.parse(profileJsonEl.value);
    const validation = UserProfileSchema.safeParse(parsed);
    if (!validation.success) {
      showStatus(profileStatusEl, `Invalid profile: ${validation.error.message}`, true);
      return;
    }
    await browser.storage.local.set({ [PROFILE_STORAGE_KEY]: validation.data });
    showStatus(profileStatusEl, 'Profile saved successfully!');
  } catch (err: any) {
    showStatus(profileStatusEl, `JSON Parse Error: ${err.message}`, true);
  }
});

btnLoadSample.addEventListener('click', () => {
  profileJsonEl.value = JSON.stringify(sampleProfile, null, 2);
  showStatus(profileStatusEl, 'Sample profile loaded (not yet saved). Click Save to apply.');
});

async function saveCurrentSettings(): Promise<ExtensionSettings> {
  const stored = await browser.storage.local.get(SETTINGS_STORAGE_KEY);
  const current: ExtensionSettings = {
    ...DEFAULT_SETTINGS,
    ...(stored[SETTINGS_STORAGE_KEY] as ExtensionSettings | undefined),
  };

  const updated: ExtensionSettings = {
    ...current,
    llmBaseUrl: llmBaseUrlEl.value.trim() || DEFAULT_SETTINGS.llmBaseUrl,
    llmModel: llmModelEl.value.trim() || DEFAULT_SETTINGS.llmModel,
    llmApiKey: llmApiKeyEl.value.trim(),
    dateFormat: dateFormatEl.value as any,
    debugMode: debugModeEl.checked,
  };

  await browser.storage.local.set({ [SETTINGS_STORAGE_KEY]: updated });
  return updated;
}

btnSaveSettings.addEventListener('click', async () => {
  try {
    await saveCurrentSettings();
    showStatus(settingsStatusEl, 'Settings saved successfully!');
  } catch (err: any) {
    showStatus(settingsStatusEl, `Error saving settings: ${err.message}`, true);
  }
});

debugModeEl.addEventListener('change', async () => {
  await saveCurrentSettings();
});

btnTestLlm.addEventListener('click', async () => {
  btnTestLlm.disabled = true;
  btnTestLlm.textContent = 'Testing...';
  try {
    const res = await browser.runtime.sendMessage({
      action: 'TEST_LLM_CONNECTION',
      data: {
        baseUrl: llmBaseUrlEl.value.trim(),
        model: llmModelEl.value.trim(),
        apiKey: llmApiKeyEl.value.trim(),
      },
    });

    if (res && res.success) {
      showStatus(settingsStatusEl, `Success: ${res.message}`);
    } else {
      showStatus(settingsStatusEl, `Failed: ${res?.message || 'Unknown error'}`, true);
    }
  } catch (err: any) {
    showStatus(settingsStatusEl, `Error: ${err.message}`, true);
  } finally {
    btnTestLlm.disabled = false;
    btnTestLlm.textContent = 'Test Connection';
  }
});

btnClearCache.addEventListener('click', async () => {
  try {
    const res = await browser.runtime.sendMessage({ action: 'CLEAR_CACHE' });
    if (res && res.success) {
      showStatus(cacheStatusEl, 'All mapping caches cleared successfully!');
    } else {
      showStatus(cacheStatusEl, 'Failed to clear cache.', true);
    }
  } catch (err: any) {
    showStatus(cacheStatusEl, `Error clearing cache: ${err.message}`, true);
  }
});

loadData();
