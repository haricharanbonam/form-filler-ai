import type { FieldDescriptor, FieldKind, Mapping, UserProfile } from '../shared/types';
import { renderTemplate } from '../shared/template';
import { matchOption } from '../shared/optionsMatcher';
import { formatProfileValue, isMetadataPath, resolveProfilePath } from '../shared/profile';

export interface UndoRecord {
  element: HTMLElement;
  previousValue: string;
  previousChecked?: boolean;
  kind: FieldKind;
}

export interface FillReport {
  filledCount: number;
  amberCount: number;
  undoRecords: UndoRecord[];
}

export interface FillStrategy {
  fill(el: HTMLElement, value: string): boolean;
}

/**
 * Strategy 1: execCommand ('insertText')
 */
export const ExecCommandStrategy: FillStrategy = {
  fill(el: HTMLElement, value: string): boolean {
    try {
      el.focus();
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        el.select();
      }
      if (typeof document.execCommand === 'function') {
        const success = document.execCommand('insertText', false, value);
        if (success) {
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
          return true;
        }
      }
    } catch {
      // execCommand may throw or not be supported in environment
    }
    return false;
  },
};

/**
 * Strategy 2: Native property descriptor setter
 * Bypasses React / modern SPA synthetic event tracking.
 */
export const NativeSetterStrategy: FillStrategy = {
  fill(el: HTMLElement, value: string): boolean {
    try {
      el.focus();
      if (el instanceof HTMLInputElement) {
        const prototype = Object.getPrototypeOf(el);
        const descriptor = Object.getOwnPropertyDescriptor(prototype, 'value') ||
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
        if (descriptor?.set) {
          descriptor.set.call(el, value);
        } else {
          el.value = value;
        }
      } else if (el instanceof HTMLTextAreaElement) {
        const prototype = Object.getPrototypeOf(el);
        const descriptor = Object.getOwnPropertyDescriptor(prototype, 'value') ||
          Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
        if (descriptor?.set) {
          descriptor.set.call(el, value);
        } else {
          el.value = value;
        }
      } else {
        el.textContent = value;
      }

      // Also set Google Forms attributes if present
      el.setAttribute('data-initial-value', value);
      el.setAttribute('badinput', 'false');

      // Dispatch realistic input event sequence
      try {
        const inputEvt = new InputEvent('input', {
          bubbles: true,
          composed: true,
          inputType: 'insertText',
          data: value,
        });
        el.dispatchEvent(inputEvt);
      } catch {
        el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      }

      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
      return true;
    } catch {
      return false;
    }
  },
};

export function markElementStatus(el: HTMLElement, status: 'filled' | 'amber'): void {
  if (status === 'filled') {
    el.classList.remove('ff-amber');
    el.classList.add('ff-filled');
    el.style.outline = '2px solid #22c55e';
    el.setAttribute('data-ff-status', 'filled');
  } else {
    el.classList.remove('ff-filled');
    el.classList.add('ff-amber');
    el.style.outline = '2px solid #f59e0b';
    el.setAttribute('data-ff-status', 'amber');
  }
}

export function clearElementStatus(el: HTMLElement): void {
  el.classList.remove('ff-filled', 'ff-amber');
  el.style.outline = '';
  el.removeAttribute('data-ff-status');
}

/**
 * Format ISO date string according to field hints or pattern
 */
export function formatDateValue(
  isoDateStr: string,
  hintPattern?: string,
  configuredFormat: 'ISO' | 'DMY' | 'MDY' = 'ISO'
): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDateStr)) {
    return isoDateStr;
  }

  const [year, month, day] = isoDateStr.split('-');
  const normPattern = (hintPattern || '').toLowerCase();

  if (normPattern.includes('dd/mm/yyyy') || normPattern.includes('dd-mm-yyyy') || configuredFormat === 'DMY') {
    return `${day}/${month}/${year}`;
  }
  if (normPattern.includes('mm/dd/yyyy') || normPattern.includes('mm-dd-yyyy') || configuredFormat === 'MDY') {
    return `${month}/${day}/${year}`;
  }

  return isoDateStr; // Default ISO
}

/**
 * Fill a single field descriptor with its mapped value from profile
 */
export function fillField(
  descriptor: FieldDescriptor,
  targetEl: HTMLElement | HTMLElement[],
  mapping: Mapping,
  profile: UserProfile,
  configuredDateFormat: 'ISO' | 'DMY' | 'MDY' = 'ISO',
  strategies: FillStrategy[] = [ExecCommandStrategy, NativeSetterStrategy]
): { success: boolean; amber: boolean; undo?: UndoRecord } {
  // Resolve value to fill
  let valueToFill: string | number | boolean | null = null;
  if (mapping.template) {
    valueToFill = renderTemplate(mapping.template, profile, descriptor.kind);
  } else if (mapping.key && !isMetadataPath(mapping.key)) {
    const rawValue = resolveProfilePath(profile, mapping.key);
    valueToFill = formatProfileValue(rawValue, mapping.key, profile, descriptor.kind);
  }

  if (valueToFill === null || valueToFill === undefined || valueToFill === '') {
    return { success: false, amber: false };
  }

  // Handle radio group
  if (descriptor.kind === 'radio' && Array.isArray(targetEl)) {
    const radioInputs = targetEl as HTMLInputElement[];
    const labels = descriptor.options || radioInputs.map((r) => r.value);
    const matchedLabel = matchOption(valueToFill, labels);
    if (!matchedLabel) {
      radioInputs.forEach((r) => markElementStatus(r, 'amber'));
      return { success: false, amber: true };
    }

    const idx = labels.indexOf(matchedLabel);
    const targetRadio = radioInputs[idx] || radioInputs.find((r) => r.value === matchedLabel);
    if (targetRadio) {
      const undo: UndoRecord = {
        element: targetRadio,
        previousValue: '',
        previousChecked: targetRadio.checked,
        kind: 'radio',
      };
      targetRadio.checked = true;
      targetRadio.click();
      targetRadio.dispatchEvent(new Event('change', { bubbles: true }));
      markElementStatus(targetRadio, 'filled');
      return { success: true, amber: false, undo };
    }
    return { success: false, amber: true };
  }

  // Handle single element
  const el = Array.isArray(targetEl) ? targetEl[0]! : targetEl;

  // Handle select
  if (descriptor.kind === 'select' && el instanceof HTMLSelectElement) {
    const optionsText = Array.from(el.options).map((o) => (o.text || o.value).trim());
    const matched = matchOption(valueToFill, optionsText);
    if (!matched) {
      markElementStatus(el, 'amber');
      return { success: false, amber: true };
    }

    const undo: UndoRecord = {
      element: el,
      previousValue: el.value,
      kind: 'select',
    };

    const targetOpt = Array.from(el.options).find((o) => (o.text || o.value).trim() === matched);
    if (targetOpt) {
      el.value = targetOpt.value;
      const prototype = Object.getPrototypeOf(el);
      const descriptorSet = Object.getOwnPropertyDescriptor(prototype, 'value')?.set ||
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      if (descriptorSet) {
        descriptorSet.call(el, targetOpt.value);
      }
      el.selectedIndex = targetOpt.index;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      markElementStatus(el, 'filled');
      return { success: true, amber: false, undo };
    }
    markElementStatus(el, 'amber');
    return { success: false, amber: true };
  }

  // Handle date input
  let strValue = String(valueToFill);
  if (descriptor.kind === 'date') {
    if (el instanceof HTMLInputElement && el.type === 'date') {
      strValue = formatDateValue(strValue, 'yyyy-mm-dd', 'ISO');
    } else {
      strValue = formatDateValue(strValue, descriptor.placeholder || descriptor.pattern, configuredDateFormat);
    }
  }

  // Handle text-like, textarea, richtext
  const undo: UndoRecord = {
    element: el,
    previousValue: el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value : el.textContent || '',
    kind: descriptor.kind,
  };

  let filled = false;
  for (const strategy of strategies) {
    strategy.fill(el, strValue);
    const currentVal = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value : el.textContent || '';
    if (currentVal.trim() === strValue.trim()) {
      filled = true;
      break;
    }
  }

  if (filled) {
    markElementStatus(el, 'filled');
    return { success: true, amber: false, undo };
  } else {
    markElementStatus(el, 'amber');
    return { success: false, amber: true };
  }
}

/**
 * Undo all filled changes in a batch
 */
export function undoFill(records: UndoRecord[]): void {
  for (const record of records) {
    const el = record.element;
    clearElementStatus(el);
    if (record.kind === 'radio' && el instanceof HTMLInputElement) {
      el.checked = Boolean(record.previousChecked);
    } else if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      NativeSetterStrategy.fill(el, record.previousValue);
    } else if (el instanceof HTMLSelectElement) {
      el.value = record.previousValue;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      el.textContent = record.previousValue;
    }
  }
}
