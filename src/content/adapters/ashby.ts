export function isAshby(hostname: string, doc: Document = document): boolean {
  if (hostname.includes('ashbyhq.com') || hostname.includes('jobs.ashbyhq.com')) {
    return true;
  }
  if (doc.querySelector('[data-ashby]') || doc.querySelector('form[action*="ashby"]')) {
    return true;
  }
  return false;
}
