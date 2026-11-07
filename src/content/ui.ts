let currentToastEl: HTMLElement | null = null;
let toastTimeout: NodeJS.Timeout | null = null;

export function showToast(
  message: string,
  onUndo?: () => void,
  durationMs = 6000
): void {
  hideToast();

  const container = document.createElement('div');
  container.id = 'formfill-toast-wrapper';
  container.setAttribute(
    'style',
    'position: fixed; bottom: 20px; right: 20px; z-index: 2147483647; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 14px;'
  );

  const box = document.createElement('div');
  box.setAttribute(
    'style',
    'display: flex; align-items: center; gap: 12px; background: #1e293b; color: #f8fafc; padding: 10px 16px; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); border: 1px solid #334155;'
  );

  const textSpan = document.createElement('span');
  textSpan.textContent = message;
  box.appendChild(textSpan);

  if (onUndo) {
    const undoBtn = document.createElement('button');
    undoBtn.textContent = 'Undo';
    undoBtn.setAttribute(
      'style',
      'background: #3b82f6; color: white; border: none; padding: 4px 10px; border-radius: 4px; cursor: pointer; font-weight: 600; font-size: 13px;'
    );
    undoBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      hideToast();
      onUndo();
    });
    box.appendChild(undoBtn);
  }

  const closeBtn = document.createElement('button');
  closeBtn.textContent = '✕';
  closeBtn.setAttribute(
    'style',
    'background: transparent; color: #94a3b8; border: none; cursor: pointer; font-size: 14px; padding: 0 2px;'
  );
  closeBtn.addEventListener('click', () => hideToast());
  box.appendChild(closeBtn);

  container.appendChild(box);
  document.body.appendChild(container);
  currentToastEl = container;

  if (durationMs > 0) {
    toastTimeout = setTimeout(() => hideToast(), durationMs);
  }
}

export function hideToast(): void {
  if (toastTimeout) {
    clearTimeout(toastTimeout);
    toastTimeout = null;
  }
  if (currentToastEl && currentToastEl.parentElement) {
    currentToastEl.parentElement.removeChild(currentToastEl);
  }
  currentToastEl = null;
}
