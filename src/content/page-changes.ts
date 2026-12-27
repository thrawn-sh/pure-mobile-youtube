// One observer for the changes of the whole page, shared by the parts of the
// extension that react to them: m.youtube.com changes its DOM all the time,
// and every observer of the whole document costs on each of these changes.

type Listener = () => void;

// Besides added and removed elements: the autoplay switch and the countdown
// to the next video, which the player turns on through these attributes.
export const watchedAttributes = ["aria-pressed", "data-has-timer-countdown"];

const listeners = new Set<Listener>();
let observer: MutationObserver | undefined;

function notify(): void {
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch (error) {
      // reported, without keeping the other listeners from running
      queueMicrotask(() => {
        throw error;
      });
    }
  }
}

// Calls the listener after the page has changed; returns the function that
// stops it.
export function watchPageChanges(listener: Listener): () => void {
  listeners.add(listener);
  if (observer === undefined) {
    observer = new MutationObserver(notify);
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: watchedAttributes });
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      observer?.disconnect();
      observer = undefined;
    }
  };
}
