export function isWorkable(hostname: string, doc: Document = document): boolean {
  if (hostname.includes('workable.com') || hostname.includes('apply.workable.com')) {
    return true;
  }
  if (doc.querySelector('[data-ui="application-form"]') || doc.querySelector('form[action*="workable"]')) {
    return true;
  }
  return false;
}
