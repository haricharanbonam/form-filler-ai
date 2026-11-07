import { getCleanText } from '../scanner';

const EEO_PATTERNS =
  /demographic|eeo|equal opportunity|race|ethnicity|veteran|disability|gender identity|sexual orientation/i;

export function isGreenhouse(hostname: string, doc: Document = document): boolean {
  if (hostname.includes('greenhouse.io') || hostname.includes('boards.greenhouse.io')) {
    return true;
  }
  if (doc.querySelector('#application_form') || doc.querySelector('[data-provides="greenhouse"]')) {
    return true;
  }
  return false;
}

/**
 * Checks if a question element belongs to EEO / Voluntary Self-Identification
 * that must be left blank unless explicitly mapped.
 */
export function isGreenhouseEeoQuestion(el: HTMLElement): boolean {
  const container = el.closest('.field, .eeo-section, fieldset, [class*="eeo" i]') || el.parentElement;
  if (!container) return false;

  const text = getCleanText(container.textContent || '');
  return EEO_PATTERNS.test(text);
}
