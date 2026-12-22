import type { FieldDescriptor, FieldKind } from '../shared/types';

const CONSENT_TERMS_REGEX =
  /agree|consent|terms|privacy policy|conditions|authorize|authorization|certify|acknowledge|declaration/i;

const CAPTCHA_REGEX = /captcha|recaptcha|hcaptcha|turnstile|robot/i;

let nextFieldId = 1;
export function resetFieldIdCounter(): void {
  nextFieldId = 1;
}

export function generateFieldId(): string {
  return `ff_field_${nextFieldId++}`;
}

export interface ScanResult {
  descriptors: FieldDescriptor[];
  elementMap: Map<string, HTMLElement | HTMLElement[]>;
}

function cssEscape(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/([!"#$%&'()*+,.\/:;<=>?@[\\\]^`{|}~])/g, '\\$1');
}

export function isElementVisible(el: HTMLElement): boolean {
  if (el.hidden || el.style.display === 'none' || el.style.visibility === 'hidden') {
    return false;
  }
  if (el.getAttribute('aria-hidden') === 'true') {
    return false;
  }
  return true;
}

export function getCleanText(text: string | null | undefined): string {
  if (!text) return '';
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Resolves label for an input element via:
 * 1. aria-labelledby
 * 2. aria-label
 * 3. <label for="...">
 * 4. Ancestor <label>
 * 5. Nearest heading / legend / [role=heading]
 * 6. placeholder / title / name / id
 */
export function getFieldLabel(el: HTMLElement): string {
  // 1. aria-labelledby
  const labelledBy = el.getAttribute('aria-labelledby');
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => {
        const target = el.ownerDocument.getElementById(id);
        return target ? getCleanText(target.textContent) : '';
      })
      .filter(Boolean)
      .join(' ');
    if (text) return text;
  }

  // 2. aria-label
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel && getCleanText(ariaLabel)) {
    return getCleanText(ariaLabel);
  }

  // 3. label for="..."
  if (el.id) {
    const labelFor = el.ownerDocument.querySelector(`label[for="${cssEscape(el.id)}"]`);
    if (labelFor && getCleanText(labelFor.textContent)) {
      return getCleanText(labelFor.textContent);
    }
  }

  // 4. Ancestor label
  const ancestorLabel = el.closest('label');
  if (ancestorLabel) {
    // Clone node and remove inputs inside it to avoid including option/input text in label
    const clone = ancestorLabel.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('input, select, textarea, button').forEach((n) => n.remove());
    const labelText = getCleanText(clone.textContent);
    if (labelText) return labelText;
  }

  // 5. Look for preceding label or nearest heading / legend / role=heading in container
  const container =
    el.closest('div[role="listitem"]') ||
    el.closest('fieldset') ||
    el.closest('.form-group, .field, [class*="form-group" i], [class*="field" i]') ||
    el.parentElement;

  if (container) {
    // Check legend if fieldset
    const legend = container.querySelector('legend');
    if (legend && getCleanText(legend.textContent)) {
      return getCleanText(legend.textContent);
    }

    // Check heading
    const heading = container.querySelector('h1, h2, h3, h4, h5, h6, [role="heading"]');
    if (heading && getCleanText(heading.textContent)) {
      return getCleanText(heading.textContent);
    }

    // Check preceding label inside the container
    const internalLabel = container.querySelector('label');
    if (internalLabel && getCleanText(internalLabel.textContent)) {
      return getCleanText(internalLabel.textContent);
    }
  }

  // 6. Fallback: placeholder or name or title
  const placeholder = el.getAttribute('placeholder');
  if (placeholder && getCleanText(placeholder)) return getCleanText(placeholder);

  const title = el.getAttribute('title');
  if (title && getCleanText(title)) return getCleanText(title);

  const name = el.getAttribute('name');
  if (name && getCleanText(name)) return getCleanText(name);

  return '';
}

export function getNearestSection(el: HTMLElement): string | undefined {
  const fieldset = el.closest('fieldset');
  if (fieldset) {
    const legend = fieldset.querySelector('legend');
    if (legend && getCleanText(legend.textContent)) {
      return getCleanText(legend.textContent);
    }
  }

  // Look for preceding h1..h4
  let prev = el.previousElementSibling;
  while (prev) {
    if (/^H[1-4]$/i.test(prev.tagName)) {
      return getCleanText(prev.textContent);
    }
    prev = prev.previousElementSibling;
  }

  return undefined;
}

const REPEATED_SECTION_INDEX_REGEX =
  /\b(?:project|experience|education|certification|internship|employment|job|work|publication|award)\s*#?\s*(\d+)\b/i;

export function inferGroupIndex(section?: string, name?: string): number | undefined {
  if (name) {
    const bracketMatch = /\[(\d+)\]/.exec(name);
    if (bracketMatch && bracketMatch[1] !== undefined) {
      return Number(bracketMatch[1]);
    }
    const dotMatch = /\.(\d+)\./.exec(name);
    if (dotMatch && dotMatch[1] !== undefined) {
      return Number(dotMatch[1]);
    }
  }

  if (section) {
    const secMatch = REPEATED_SECTION_INDEX_REGEX.exec(section);
    if (secMatch && secMatch[1] !== undefined) {
      const idx = Number(secMatch[1]) - 1;
      if (idx >= 0) return idx;
    }
  }

  return undefined;
}

/**
 * Checks if a field should be skipped according to Hard Rule 2:
 * "NEVER fill: password, file, hidden, disabled, readonly, captcha, consent/terms/authorization checkboxes,
 * or any field that already has a value."
 */
export function shouldSkipElement(el: HTMLElement): boolean {
  if (!isElementVisible(el)) return true;

  // Disabled or readonly
  if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return true;
  if (el.hasAttribute('readonly') || el.getAttribute('aria-readonly') === 'true') return true;

  if (el instanceof HTMLInputElement) {
    const type = el.type.toLowerCase();
    if (['password', 'file', 'hidden', 'submit', 'button', 'reset', 'image'].includes(type)) {
      return true;
    }
    // Already has a value
    if (type !== 'radio' && type !== 'checkbox' && el.value.trim().length > 0) {
      return true;
    }
    // Radio / checkbox already checked
    if ((type === 'radio' || type === 'checkbox') && el.checked) {
      return true;
    }
  } else if (el instanceof HTMLTextAreaElement) {
    if (el.value.trim().length > 0) return true;
  } else if (el instanceof HTMLSelectElement) {
    // If has selected option with non-empty value and not a placeholder option like "Select..."
    if (el.selectedIndex > 0) {
      const selectedOpt = el.options[el.selectedIndex];
      if (selectedOpt && selectedOpt.value.trim() !== '' && !/select|choose/i.test(selectedOpt.text)) {
        return true;
      }
    }
  } else if (el.isContentEditable || el.getAttribute('contenteditable') === 'true') {
    if (el.textContent && el.textContent.trim().length > 0) {
      return true;
    }
  }

  // Check captcha indicators
  const idAndClass = `${el.id} ${el.className} ${el.getAttribute('name') || ''}`;
  if (CAPTCHA_REGEX.test(idAndClass)) return true;

  return false;
}

function determineInputKind(el: HTMLElement): FieldKind {
  if (el instanceof HTMLTextAreaElement) return 'textarea';
  if (el instanceof HTMLSelectElement) return 'select';

  if (el.isContentEditable || el.getAttribute('contenteditable') === 'true') {
    return 'richtext';
  }

  const role = el.getAttribute('role');
  if (role === 'combobox') return 'combobox';
  if (role === 'textbox' && el.getAttribute('aria-multiline') === 'true') return 'textarea';

  if (el instanceof HTMLInputElement) {
    const type = el.type.toLowerCase();
    if (type === 'email') return 'email';
    if (type === 'tel') return 'tel';
    if (type === 'url') return 'url';
    if (type === 'number') return 'number';
    if (type === 'date') return 'date';
    if (type === 'radio') return 'radio';
    if (type === 'checkbox') return 'checkbox';
    return 'text';
  }

  return 'text';
}

function collectAllFormElements(root: ParentNode): HTMLElement[] {
  const elements: HTMLElement[] = [];

  function traverse(node: ParentNode) {
    const candidates = node.querySelectorAll<HTMLElement>(
      'input, textarea, select, [contenteditable="true"], [role="combobox"], div[role="radio"], div[role="checkbox"], div[role="listbox"]'
    );
    for (const el of Array.from(candidates)) {
      elements.push(el);
      if (el.shadowRoot) {
        traverse(el.shadowRoot);
      }
    }

    // Traverse same-origin iframes
    const iframes = node.querySelectorAll<HTMLIFrameElement>('iframe');
    for (const iframe of Array.from(iframes)) {
      try {
        if (iframe.contentDocument && iframe.contentDocument.body) {
          traverse(iframe.contentDocument.body);
        }
      } catch {
        // Cross-origin iframe, ignore
      }
    }
  }

  traverse(root);
  return elements;
}

export function scanFields(root: ParentNode = document): ScanResult {
  const allElements = collectAllFormElements(root);
  const descriptors: FieldDescriptor[] = [];
  const elementMap = new Map<string, HTMLElement | HTMLElement[]>();

  // Group radio and checkbox inputs by their group name / container
  const radioGroups = new Map<string, HTMLInputElement[]>();
  const checkboxGroups = new Map<string, HTMLInputElement[]>();
  const handledGroupElements = new Set<HTMLElement>();

  for (const el of allElements) {
    if (el instanceof HTMLInputElement) {
      if (el.type === 'radio' && el.name) {
        const group = radioGroups.get(el.name) || [];
        group.push(el);
        radioGroups.set(el.name, group);
        handledGroupElements.add(el);
      } else if (el.type === 'checkbox' && el.name && el.name.endsWith('[]')) {
        const group = checkboxGroups.get(el.name) || [];
        group.push(el);
        checkboxGroups.set(el.name, group);
        handledGroupElements.add(el);
      }
    }
  }

  // 1. Process radio groups as single descriptors
  for (const [name, inputs] of radioGroups.entries()) {
    // If any input in the group is already checked, skip the whole group
    if (inputs.some((input) => input.checked)) continue;
    if (inputs.every((input) => shouldSkipElement(input))) continue;

    const first = inputs[0]!;
    const groupContainer = first.closest('fieldset, div[role="radiogroup"], div[role="listitem"], .form-group') || first.parentElement!;
    let groupLabel = '';
    const legend = groupContainer.querySelector('legend, [role="heading"], label');
    if (legend && getCleanText(legend.textContent)) {
      groupLabel = getCleanText(legend.textContent);
    } else {
      groupLabel = getFieldLabel(first) || name;
    }

    const options: string[] = [];
    for (const input of inputs) {
      const optLabel = getFieldLabel(input) || input.value;
      if (optLabel) options.push(optLabel);
    }

    const id = generateFieldId();
    descriptors.push({
      id,
      kind: 'radio',
      label: groupLabel,
      name,
      options,
      section: getNearestSection(first),
      required: inputs.some((i) => i.required),
    });
    elementMap.set(id, inputs);
  }

  // 2. Process multi-checkbox groups
  for (const [name, inputs] of checkboxGroups.entries()) {
    if (inputs.some((input) => input.checked)) continue;
    if (inputs.every((input) => shouldSkipElement(input))) continue;

    const first = inputs[0]!;
    const groupContainer = first.closest('fieldset, div[role="group"], div[role="listitem"]') || first.parentElement!;
    let groupLabel = '';
    const legend = groupContainer.querySelector('legend, [role="heading"], label');
    if (legend && getCleanText(legend.textContent)) {
      groupLabel = getCleanText(legend.textContent);
    } else {
      groupLabel = getFieldLabel(first) || name;
    }

    // Skip consent/terms checkbox group
    if (CONSENT_TERMS_REGEX.test(groupLabel)) continue;

    const options: string[] = [];
    for (const input of inputs) {
      const optLabel = getFieldLabel(input) || input.value;
      if (optLabel) options.push(optLabel);
    }

    const id = generateFieldId();
    descriptors.push({
      id,
      kind: 'checkbox',
      label: groupLabel,
      name,
      options,
      section: getNearestSection(first),
      required: inputs.some((i) => i.required),
    });
    elementMap.set(id, inputs);
  }

  // 3. Process standalone inputs, selects, textareas, comboboxes, richtext
  for (const el of allElements) {
    if (handledGroupElements.has(el)) continue;
    if (shouldSkipElement(el)) continue;

    const label = getFieldLabel(el);
    const kind = determineInputKind(el);

    // Skip consent/terms single checkbox
    if (kind === 'checkbox' && (CONSENT_TERMS_REGEX.test(label) || CONSENT_TERMS_REGEX.test(el.id || ''))) {
      continue;
    }

    let options: string[] | undefined;
    if (el instanceof HTMLSelectElement) {
      options = Array.from(el.options)
        .map((o) => getCleanText(o.text || o.value))
        .filter((t) => Boolean(t) && !/^(select|choose|--)/i.test(t));
    }

    const section = getNearestSection(el);
    const nameAttr = el.getAttribute('name') || undefined;
    const groupIndex = inferGroupIndex(section, nameAttr);

    const id = generateFieldId();
    const descriptor: FieldDescriptor = {
      id,
      kind,
      label,
      name: nameAttr,
      htmlId: el.id || undefined,
      placeholder: el.getAttribute('placeholder') || undefined,
      autocomplete: el.getAttribute('autocomplete') || undefined,
      inputType: el instanceof HTMLInputElement ? el.type : undefined,
      section,
      options,
      required: el.hasAttribute('required') || el.getAttribute('aria-required') === 'true',
      groupIndex,
    };

    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      if (el.maxLength > 0 && el.maxLength < 100000) {
        descriptor.maxLength = el.maxLength;
      }
      if (el instanceof HTMLInputElement && el.pattern) {
        descriptor.pattern = el.pattern;
      }
    }

    descriptors.push(descriptor);
    elementMap.set(id, el);
  }

  return { descriptors, elementMap };
}
