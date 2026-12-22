import { browser } from 'wxt/browser';
import { scanAdaptedFields } from '../src/content/adapters/index';
import { resolveDeterministically } from '../src/shared/synonyms';
import { fillField, undoFill, type UndoRecord } from '../src/content/fill';
import {
  computeProfileFields,
  extractProfileMetadata,
  getAvailableProfileKeys,
  getProfileKeyDefs,
  isMetadataPath,
} from '../src/shared/profile';
import { DEFAULT_SETTINGS, PROFILE_STORAGE_KEY, SETTINGS_STORAGE_KEY } from '../src/shared/options';
import type {
  ExtensionSettings,
  FieldDescriptor,
  Mapping,
  UserProfile,
} from '../src/shared/types';
import { showToast } from '../src/content/ui';
import { observeFormMutations } from '../src/content/observer';

export default defineContentScript({
  matches: ['*://*/*'],
  allFrames: true,
  runAt: 'document_idle',
  main() {
    const filledElements = new Set<HTMLElement>();
    const sessionUndoRecords: UndoRecord[] = [];
    let isFillingInProgress = false;

    async function executeFillPass(isManualTrigger = false): Promise<{ count: number; reason?: string }> {
      if (isFillingInProgress) return { count: 0, reason: 'in_progress' };
      isFillingInProgress = true;

      try {
        const hostname = window.location.hostname;
        const stored = await browser.storage.local.get([SETTINGS_STORAGE_KEY, PROFILE_STORAGE_KEY]);
        const settings: ExtensionSettings = {
          ...DEFAULT_SETTINGS,
          ...(stored[SETTINGS_STORAGE_KEY] as ExtensionSettings | undefined),
        };

        if (!isManualTrigger) {
          if (!settings.enabled) return { count: 0, reason: 'disabled' };
          if (settings.siteOverrides[hostname] === false) return { count: 0, reason: 'site_disabled' };
        }

        const rawProfile = (stored[PROFILE_STORAGE_KEY] as UserProfile | undefined) || {};
        if (Object.keys(rawProfile).length === 0) {
          if (isManualTrigger) {
            showToast('No profile found. Click ⚙ Options to save your profile.');
          }
          return { count: 0, reason: 'no_profile' };
        }

        const profile = computeProfileFields(rawProfile);
        const profileDefs = getProfileKeyDefs(profile);
        const availableKeys = getAvailableProfileKeys(profile);
        const customMetadata = extractProfileMetadata(profile);

        // Scan page elements
        const { descriptors, elementMap } = scanAdaptedFields(hostname, document);

        // Filter out elements already filled in this session
        const pendingDescriptors: FieldDescriptor[] = [];
        for (const desc of descriptors) {
          const el = elementMap.get(desc.id);
          const firstEl = Array.isArray(el) ? el[0] : el;
          if (firstEl && !filledElements.has(firstEl)) {
            pendingDescriptors.push(desc);
          }
        }

        if (pendingDescriptors.length === 0) return { count: 0, reason: 'no_unfilled_descriptors' };

        // 1. Deterministic resolution
        const mappings: Mapping[] = [];
        const unresolved: FieldDescriptor[] = [];

        for (const desc of pendingDescriptors) {
          const deterministicMapping = resolveDeterministically(desc, availableKeys, customMetadata);
          if (deterministicMapping) {
            mappings.push(deterministicMapping);
          } else {
            unresolved.push(desc);
          }
        }

        // 2. Query LLM via background worker if unresolved fields exist
        if (unresolved.length > 0) {
          try {
            const response = await browser.runtime.sendMessage({
              action: 'RESOLVE_FIELDS',
              data: {
                site: hostname,
                unresolvedFields: unresolved,
                profileKeyDefs: profileDefs,
              },
            });
            if (response?.mappings && Array.isArray(response.mappings)) {
              mappings.push(...response.mappings);
            }
          } catch (err) {
            if (settings.debugMode) {
              console.warn('[formfill] LLM resolution error:', err);
            }
          }
        }

        // Debug logging (NEVER log profile values)
        if (settings.debugMode) {
          console.groupCollapsed('[formfill] Scan & Resolution Debug');
          console.log('Site:', hostname);
          console.log('Scanned Descriptors:', pendingDescriptors);
          console.log('Chosen Mappings:', mappings);
          console.groupEnd();
        }

        // 3. Apply fills locally in content script
        const mappingMap = new Map<string, Mapping>(mappings.map((m) => [m.field_id, m]));
        const passUndoRecords: UndoRecord[] = [];
        let newlyFilledCount = 0;

        for (const desc of pendingDescriptors) {
          const mapping = mappingMap.get(desc.id);
          if (!mapping || (!mapping.key && !mapping.template)) continue;
          if (mapping.key && (isMetadataPath(mapping.key) || !availableKeys.has(mapping.key))) {
            continue;
          }

          const targetEl = elementMap.get(desc.id);
          if (!targetEl) continue;

          const res = fillField(desc, targetEl, mapping, profile, settings.dateFormat);
          if (res.success) {
            newlyFilledCount++;
            if (Array.isArray(targetEl)) {
              targetEl.forEach((e) => filledElements.add(e));
            } else {
              filledElements.add(targetEl);
            }
            if (res.undo) {
              passUndoRecords.push(res.undo);
              sessionUndoRecords.push(res.undo);
            }
          }
        }

        if (newlyFilledCount > 0) {
          showToast(`Filled ${newlyFilledCount} fields`, () => {
            undoFill(passUndoRecords);
            for (const r of passUndoRecords) {
              filledElements.delete(r.element);
            }
          });
        }

        return { count: newlyFilledCount };
      } finally {
        isFillingInProgress = false;
      }
    }

    // Message listener for popup actions
    browser.runtime.onMessage.addListener((message: any, _sender: any, sendResponse: (res?: any) => void) => {
      if (message.action === 'FILL_NOW') {
        executeFillPass(true)
          .then((res) => {
            if (res?.reason === 'no_profile') {
              sendResponse({ success: false, message: 'No profile found! Click ⚙ to save your profile.' });
            } else if (res?.count === 0) {
              sendResponse({ success: false, message: '0 fields filled (no matching unfilled fields).' });
            } else {
              sendResponse({ success: true, message: `Filled ${res?.count} fields!` });
            }
          })
          .catch((err) => sendResponse({ success: false, message: String(err) }));
        return true;
      }

      if (message.action === 'GET_DEBUG_SCAN') {
        try {
          const hostname = window.location.hostname;
          const { descriptors } = scanAdaptedFields(hostname, document);
          // Only send descriptors (no values)
          sendResponse({ site: hostname, fields: descriptors });
        } catch (err) {
          sendResponse({ error: String(err) });
        }
        return false;
      }

      return false;
    });

    // Run initial pass
    executeFillPass(false);

    // Watch for dynamic DOM changes (e.g. multi-page or SPA questions)
    observeFormMutations(() => {
      executeFillPass(false);
    }, 600);
  },
});
