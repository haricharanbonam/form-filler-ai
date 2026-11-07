import { getCleanText } from '../scanner';

export function isWorkday(hostname: string, doc: Document = document): boolean {
  if (hostname.includes('workday.com') || hostname.includes('myworkdayjobs.com')) {
    return true;
  }
  if (doc.querySelector('[data-automation-id]') || doc.querySelector('[data-uxi-element-id]')) {
    return true;
  }
  return false;
}

export function getWorkdayCurrentStage(doc: Document = document): string | null {
  const progressBar = doc.querySelector('[data-automation-id="progressBar"]');
  if (!progressBar) return null;
  const activeStep = progressBar.querySelector('[data-automation-id="progressBarActiveStep"]');
  if (!activeStep) return null;
  return getCleanText(activeStep.textContent);
}

/**
 * Extracts label specifically for Workday inputs using data-automation-id or nearby container
 */
export function getWorkdayAutomationLabel(el: HTMLElement): string | null {
  const automationId = el.getAttribute('data-automation-id');
  if (automationId) {
    if (/firstName/i.test(automationId)) return 'First Name';
    if (/lastName/i.test(automationId)) return 'Last Name';
    if (/email/i.test(automationId)) return 'Email';
    if (/phone/i.test(automationId)) return 'Phone';
    if (/postalCode|zipCode/i.test(automationId)) return 'Postal Code';
    if (/city/i.test(automationId)) return 'City';
    if (/country/i.test(automationId)) return 'Country';
  }
  return null;
}
