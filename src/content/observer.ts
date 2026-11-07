let observer: MutationObserver | null = null;
let debounceTimer: NodeJS.Timeout | null = null;

export function observeFormMutations(
  onMutationTrigger: () => void,
  debounceMs = 600,
  targetNode: Node = document.body || document.documentElement
): { disconnect: () => void } {
  if (observer) {
    observer.disconnect();
  }

  function handleMutations(mutations: MutationRecord[]) {
    // Only trigger if nodes were added
    let hasRelevantChanges = false;
    for (const m of mutations) {
      if (m.type === 'childList' && m.addedNodes.length > 0) {
        for (const n of Array.from(m.addedNodes)) {
          if (n instanceof HTMLElement) {
            // Ignore our own toast wrapper or status classes
            if (n.id === 'formfill-toast-wrapper' || n.classList.contains('formfill-ui')) {
              continue;
            }
            hasRelevantChanges = true;
            break;
          }
        }
      }
      if (hasRelevantChanges) break;
    }

    if (hasRelevantChanges) {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        onMutationTrigger();
      }, debounceMs);
    }
  }

  observer = new MutationObserver(handleMutations);
  observer.observe(targetNode, {
    childList: true,
    subtree: true,
  });

  return {
    disconnect() {
      if (debounceTimer) clearTimeout(debounceTimer);
      if (observer) {
        observer.disconnect();
        observer = null;
      }
    },
  };
}
