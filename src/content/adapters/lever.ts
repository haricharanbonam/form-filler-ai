export function isLever(hostname: string, doc: Document = document): boolean {
  if (hostname.includes('lever.co') || hostname.includes('jobs.lever.co')) {
    return true;
  }
  if (doc.querySelector('form.application-form') || doc.querySelector('[data-qa="btn-apply"]')) {
    return true;
  }
  return false;
}

export function isLeverFileUploadZone(el: HTMLElement): boolean {
  const container = el.closest('.resume-upload, .cover-letter-upload, [class*="upload" i], [class*="dropzone" i]');
  if (container) return true;
  if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'file') return true;
  return false;
}
