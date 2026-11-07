import type { FieldDescriptor, FieldKind } from '../../shared/types';
import { matchOption } from '../../shared/optionsMatcher';
import { generateFieldId, getCleanText } from '../scanner';
import { NativeSetterStrategy, markElementStatus } from '../fill';

export function isGoogleForms(hostname: string, doc: Document = document): boolean {
  if (hostname.includes('docs.google.com') && window.location.pathname.includes('/forms/')) {
    return true;
  }
  if (doc.querySelector('form[action*="formResponse"]') || doc.querySelector('form[action*="formRestricted"]')) {
    return true;
  }
  return false;
}

export interface GoogleFormsScanResult {
  descriptors: FieldDescriptor[];
  elementMap: Map<string, HTMLElement | HTMLElement[]>;
}

export function scanGoogleForms(root: ParentNode = document): GoogleFormsScanResult {
  const descriptors: FieldDescriptor[] = [];
  const elementMap = new Map<string, HTMLElement | HTMLElement[]>();

  const listItems = root.querySelectorAll<HTMLElement>('div[role="listitem"]');

  for (const item of Array.from(listItems)) {
    // 1. Get question heading
    const headingEl = item.querySelector<HTMLElement>('div[role="heading"]');
    if (!headingEl) continue;
    const label = getCleanText(headingEl.textContent);
    if (!label) continue;

    // 2. Radio group: div[role="radiogroup"] or multiple div[role="radio"] or inputs
    const radioGroup = item.querySelector<HTMLElement>('div[role="radiogroup"]');
    const radioElements = Array.from(
      item.querySelectorAll<HTMLElement>('div[role="radio"], input[type="radio"]')
    );

    if (radioElements.length > 0) {
      // Check if already selected
      const isAlreadyChecked = radioElements.some(
        (r) => r.getAttribute('aria-checked') === 'true' || (r instanceof HTMLInputElement && r.checked)
      );
      if (!isAlreadyChecked) {
        const options: string[] = [];
        for (const r of radioElements) {
          const optText =
            r.getAttribute('data-value') ||
            r.getAttribute('aria-label') ||
            getCleanText(r.parentElement?.textContent || r.textContent);
          if (optText) options.push(optText);
        }

        const id = generateFieldId();
        descriptors.push({
          id,
          kind: 'radio',
          label,
          options,
        });
        elementMap.set(id, radioElements);
      }
      continue;
    }

    // 3. Checkbox group: div[role="group"] or multiple div[role="checkbox"] or inputs
    const checkboxElements = Array.from(
      item.querySelectorAll<HTMLElement>('div[role="checkbox"], input[type="checkbox"]')
    );

    if (checkboxElements.length > 0) {
      const isAlreadyChecked = checkboxElements.some(
        (c) => c.getAttribute('aria-checked') === 'true' || (c instanceof HTMLInputElement && c.checked)
      );
      if (!isAlreadyChecked) {
        const options: string[] = [];
        for (const c of checkboxElements) {
          const optText =
            c.getAttribute('data-value') ||
            c.getAttribute('aria-label') ||
            getCleanText(c.parentElement?.textContent || c.textContent);
          if (optText) options.push(optText);
        }

        const id = generateFieldId();
        descriptors.push({
          id,
          kind: 'checkbox',
          label,
          options,
        });
        elementMap.set(id, checkboxElements);
      }
      continue;
    }

    // 4. Dropdown listbox: div[role="listbox"]
    const listbox = item.querySelector<HTMLElement>('div[role="listbox"]');
    if (listbox) {
      const optionEls = Array.from(item.querySelectorAll<HTMLElement>('div[role="option"]'));
      const options = optionEls
        .map((o) => o.getAttribute('data-value') || getCleanText(o.textContent))
        .filter(Boolean);

      const id = generateFieldId();
      descriptors.push({
        id,
        kind: 'select',
        label,
        options,
      });
      elementMap.set(id, listbox);
      continue;
    }

    // 5. Textarea (Long answer)
    const textarea = item.querySelector<HTMLTextAreaElement>('textarea');
    if (textarea) {
      if (textarea.value.trim().length === 0) {
        const id = generateFieldId();
        descriptors.push({
          id,
          kind: 'textarea',
          label,
        });
        elementMap.set(id, textarea);
      }
      continue;
    }

    // 6. Text input (Short answer, email, etc.)
    const input = item.querySelector<HTMLInputElement>(
      'input[type="text"], input[type="email"], input[type="number"], input[type="tel"], input[type="url"], input:not([type])'
    );
    if (input) {
      if (input.value.trim().length === 0) {
        const kind: FieldKind = input.type === 'email' ? 'email' : 'text';
        const id = generateFieldId();
        descriptors.push({
          id,
          kind,
          label,
          inputType: input.type,
        });
        elementMap.set(id, input);
      }
      continue;
    }
  }

  return { descriptors, elementMap };
}

export function fillGoogleFormsElement(
  target: HTMLElement | HTMLElement[],
  kind: FieldKind,
  value: string | number | boolean,
  options?: string[]
): boolean {
  if (Array.isArray(target)) {
    // Radio or Checkbox list
    const matchedOption = matchOption(value, options || []);
    if (!matchedOption) {
      target.forEach((el) => markElementStatus(el, 'amber'));
      return false;
    }

    const idx = (options || []).indexOf(matchedOption);
    const chosenEl = target[idx] || target[0];
    if (chosenEl) {
      chosenEl.focus?.();
      chosenEl.click();
      if (chosenEl instanceof HTMLInputElement) {
        chosenEl.checked = true;
        chosenEl.dispatchEvent(new Event('change', { bubbles: true }));
      }
      markElementStatus(chosenEl, 'filled');
      return true;
    }
    return false;
  }

  // Single listbox dropdown
  if (kind === 'select' && target.getAttribute('role') === 'listbox') {
    // Try finding matching child option or clicking to reveal
    const matchedOption = matchOption(value, options || []);
    if (!matchedOption) {
      markElementStatus(target, 'amber');
      return false;
    }
    const optionEls = Array.from(target.querySelectorAll<HTMLElement>('div[role="option"]'));
    const chosen = optionEls.find(
      (o) => (o.getAttribute('data-value') || o.textContent?.trim()) === matchedOption
    );
    if (chosen) {
      chosen.click();
      markElementStatus(target, 'filled');
      return true;
    }
    markElementStatus(target, 'amber');
    return false;
  }

  // Text or Textarea input
  const strVal = String(value);
  NativeSetterStrategy.fill(target, strVal);
  target.setAttribute('data-initial-value', strVal);
  target.setAttribute('badinput', 'false');

  // Trigger floating label hide if any nextSibling element exists
  const next = target.nextElementSibling as HTMLElement | null;
  if (next && next.classList.contains('exportLabel')) {
    next.style.display = 'none';
  }

  markElementStatus(target, 'filled');
  return true;
}
