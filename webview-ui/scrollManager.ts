export interface ScrollManager {
  scrollToBottomIfPinned(): void;
  forceScrollToBottom(): void;
  isPinned(): boolean;
}

export function createScrollManager(
  container: HTMLElement,
  onPinnedChange?: (pinned: boolean) => void
): ScrollManager {
  let pinned = true;

  const setPinned = (next: boolean) => {
    if (pinned !== next) {
      pinned = next;
      onPinnedChange?.(pinned);
    }
  };

  const updatePinned = () => {
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    setPinned(distanceFromBottom <= 36);
  };

  container.addEventListener('scroll', updatePinned, { passive: true });
  container.addEventListener(
    'wheel',
    (e) => {
      if (e.deltaY < 0) setPinned(false);
    },
    { passive: true }
  );

  return {
    scrollToBottomIfPinned() {
      if (pinned) {
        container.scrollTop = container.scrollHeight;
      }
    },
    forceScrollToBottom() {
      setPinned(true);
      container.scrollTop = container.scrollHeight;
    },
    isPinned() {
      return pinned;
    },
  };
}
