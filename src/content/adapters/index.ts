import { isGoogleForms, scanGoogleForms } from './googleforms';
import { isGreenhouse, isGreenhouseEeoQuestion } from './greenhouse';
import { isLever, isLeverFileUploadZone } from './lever';
import { isAshby } from './ashby';
import { isWorkable } from './workable';
import { isWorkday, getWorkdayAutomationLabel } from './workday';
import type { FieldDescriptor } from '../../shared/types';
import { scanFields, type ScanResult } from '../scanner';

export type SupportedSite = 'googleforms' | 'greenhouse' | 'lever' | 'ashby' | 'workable' | 'workday' | 'generic';

export function detectSite(hostname: string, doc: Document = document): SupportedSite {
  if (isGoogleForms(hostname, doc)) return 'googleforms';
  if (isGreenhouse(hostname, doc)) return 'greenhouse';
  if (isLever(hostname, doc)) return 'lever';
  if (isWorkday(hostname, doc)) return 'workday';
  if (isAshby(hostname, doc)) return 'ashby';
  if (isWorkable(hostname, doc)) return 'workable';
  return 'generic';
}

export function scanAdaptedFields(hostname: string, root: ParentNode = document): ScanResult {
  const doc = (root as Document).body ? (root as Document) : document;
  const site = detectSite(hostname, doc);

  if (site === 'googleforms') {
    return scanGoogleForms(root);
  }

  // Generic scan with ATS-specific filters
  const result = scanFields(root);

  if (site === 'greenhouse') {
    // Filter out EEO questions unless explicit
    const filteredDescriptors: FieldDescriptor[] = [];
    for (const d of result.descriptors) {
      const el = result.elementMap.get(d.id);
      const targetEl = Array.isArray(el) ? el[0] : el;
      if (targetEl && isGreenhouseEeoQuestion(targetEl)) {
        continue;
      }
      filteredDescriptors.push(d);
    }
    result.descriptors = filteredDescriptors;
  } else if (site === 'lever') {
    // Filter out file upload zones
    const filteredDescriptors: FieldDescriptor[] = [];
    for (const d of result.descriptors) {
      const el = result.elementMap.get(d.id);
      const targetEl = Array.isArray(el) ? el[0] : el;
      if (targetEl && isLeverFileUploadZone(targetEl)) {
        continue;
      }
      filteredDescriptors.push(d);
    }
    result.descriptors = filteredDescriptors;
  } else if (site === 'workday') {
    // Enhance descriptors with Workday automation labels if label was empty
    for (const d of result.descriptors) {
      if (!d.label || d.label.trim() === '') {
        const el = result.elementMap.get(d.id);
        const targetEl = Array.isArray(el) ? el[0] : el;
        if (targetEl) {
          const autoLabel = getWorkdayAutomationLabel(targetEl);
          if (autoLabel) d.label = autoLabel;
        }
      }
    }
  }

  return result;
}
