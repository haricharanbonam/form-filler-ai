import { browser } from 'wxt/browser';
import { DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY } from '../../src/shared/options';
import type { ExtensionSettings } from '../../src/shared/types';

const globalToggle = document.getElementById('global-toggle') as HTMLInputElement;
const siteToggle = document.getElementById('site-toggle') as HTMLInputElement;
const siteLabel = document.getElementById('site-label') as HTMLSpanElement;
const btnFillNow = document.getElementById('btn-fill-now') as HTMLButtonElement;
const btnCopyScan = document.getElementById('btn-copy-scan') as HTMLButtonElement;
const btnOpenOptions = document.getElementById('btn-open-options') as HTMLButtonElement;
const statusEl = document.getElementById('popup-status') as HTMLDivElement;
const statusBadge = document.getElementById('status-badge') as HTMLSpanElement;

let currentHostname = '';

function setStatus(msg: string): void {
  statusEl.textContent = msg;
  setTimeout(() => {
    if (statusEl.textContent === msg) {
      statusEl.textContent = '';
    }
  }, 4000);
}

async function getActiveTab() {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}

async function initPopup(): Promise<void> {
  const tab = await getActiveTab();
  if (tab?.url) {
    try {
      const url = new URL(tab.url);
      currentHostname = url.hostname;
      siteLabel.textContent = `Enable on ${currentHostname}`;
    } catch {
      currentHostname = '';
    }
  }

  const stored = await browser.storage.local.get(SETTINGS_STORAGE_KEY);
  const settings: ExtensionSettings = {
    ...DEFAULT_SETTINGS,
    ...(stored[SETTINGS_STORAGE_KEY] as ExtensionSettings | undefined),
  };

  globalToggle.checked = settings.enabled;
  const isSiteActive = currentHostname ? settings.siteOverrides[currentHostname] !== false : true;
  siteToggle.checked = isSiteActive;

  if (!settings.enabled || !isSiteActive) {
    statusBadge.textContent = 'Paused';
    statusBadge.style.background = '#854d0e';
    statusBadge.style.color = '#fef08a';
  } else {
    statusBadge.textContent = 'Active';
    statusBadge.style.background = '#065f46';
    statusBadge.style.color = '#34d399';
  }

  // Hide or style debug button based on setting
  if (!settings.debugMode) {
    btnCopyScan.style.opacity = '0.7';
  }
}

globalToggle.addEventListener('change', async () => {
  const stored = await browser.storage.local.get(SETTINGS_STORAGE_KEY);
  const settings: ExtensionSettings = {
    ...DEFAULT_SETTINGS,
    ...(stored[SETTINGS_STORAGE_KEY] as ExtensionSettings | undefined),
  };
  settings.enabled = globalToggle.checked;
  await browser.storage.local.set({ [SETTINGS_STORAGE_KEY]: settings });
  initPopup();
});

siteToggle.addEventListener('change', async () => {
  if (!currentHostname) return;
  const stored = await browser.storage.local.get(SETTINGS_STORAGE_KEY);
  const settings: ExtensionSettings = {
    ...DEFAULT_SETTINGS,
    ...(stored[SETTINGS_STORAGE_KEY] as ExtensionSettings | undefined),
  };
  settings.siteOverrides[currentHostname] = siteToggle.checked;
  await browser.storage.local.set({ [SETTINGS_STORAGE_KEY]: settings });
  initPopup();
});

btnFillNow.addEventListener('click', async () => {
  const tab = await getActiveTab();
  if (!tab?.id) {
    setStatus('No active tab found.');
    return;
  }
  btnFillNow.disabled = true;
  btnFillNow.textContent = 'Filling...';
  try {
    const res = await browser.tabs.sendMessage(tab.id, { action: 'FILL_NOW' });
    if (res?.message) {
      setStatus(res.message);
    } else if (res?.success) {
      setStatus('Fill completed!');
    } else {
      setStatus('Fill pass executed.');
    }
  } catch (err: any) {
    setStatus('Could not connect to page. Try refreshing the page.');
  } finally {
    btnFillNow.disabled = false;
    btnFillNow.textContent = 'Fill Now';
  }
});

btnCopyScan.addEventListener('click', async () => {
  const tab = await getActiveTab();
  if (!tab?.id) {
    setStatus('No active tab found.');
    return;
  }
  try {
    const res = await browser.tabs.sendMessage(tab.id, { action: 'GET_DEBUG_SCAN' });
    if (res && res.fields) {
      // res contains only site and descriptors, never profile values
      const jsonStr = JSON.stringify(res, null, 2);
      await navigator.clipboard.writeText(jsonStr);
      setStatus('Scan copied to clipboard!');
    } else {
      setStatus('No fields detected on current page.');
    }
  } catch (err: any) {
    setStatus('Error copying scan. Refresh the page first.');
  }
});

btnOpenOptions.addEventListener('click', () => {
  browser.runtime.openOptionsPage();
});

initPopup();
