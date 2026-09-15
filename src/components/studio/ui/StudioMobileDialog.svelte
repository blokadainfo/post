<script lang="ts">
  import X from '@lucide/svelte/icons/x';

  const { open, title, onRequestClose, bodyClass, children } = $props<{
    open: boolean;
    title: string;
    onRequestClose: () => void;
    bodyClass?: string;
    children?: import('svelte').Snippet;
  }>();

  let dialogEl: HTMLDivElement | null = $state(null);
  let contentEl: HTMLDivElement | null = $state(null);
  let hasMoreBelow = $state(false);
  let headerPointerId: number | null = null;
  let headerStartY = 0;
  const swipeDismissDistance = 72;

  function updateScrollCue() {
    if (!contentEl) return;
    const remaining = contentEl.scrollHeight - contentEl.clientHeight - contentEl.scrollTop;
    hasMoreBelow = remaining > 2;
  }

  $effect(() => {
    if (!open || !contentEl) {
      hasMoreBelow = false;
      return;
    }

    const observer = new ResizeObserver(updateScrollCue);
    observer.observe(contentEl);
    for (const child of contentEl.children) observer.observe(child);

    queueMicrotask(() => {
      dialogEl?.focus();
      updateScrollCue();
    });

    return () => observer.disconnect();
  });

  function handleKeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    onRequestClose();
  }

  function startHeaderSwipe(event: PointerEvent) {
    if (
      !event.isPrimary ||
      (event.target instanceof HTMLElement && event.target.closest('button'))
    ) {
      return;
    }

    headerPointerId = event.pointerId;
    headerStartY = event.clientY;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  function endHeaderSwipe(event: PointerEvent) {
    if (event.pointerId !== headerPointerId) return;

    headerPointerId = null;
    (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);

    if (event.clientY - headerStartY >= swipeDismissDistance) onRequestClose();
  }

  function cancelHeaderSwipe(event: PointerEvent) {
    if (event.pointerId === headerPointerId) headerPointerId = null;
  }
</script>

{#if open}
  <div
    class="fixed inset-0 z-[80] flex items-end bg-black/70 p-2 backdrop-blur-sm min-[1101px]:hidden"
  >
    <button
      type="button"
      class="absolute inset-0 cursor-default"
      aria-label={`Close ${title}`}
      onclick={onRequestClose}
    ></button>

    <div
      bind:this={dialogEl}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabindex="-1"
      class="relative flex h-[calc(100svh-1rem)] w-full flex-col overflow-hidden rounded-[1.25rem] border border-neutral-700 bg-neutral-950 text-neutral-200 shadow-2xl outline-none"
      onkeydown={handleKeydown}
    >
      <header
        class="flex shrink-0 touch-pan-y items-center justify-between border-b border-neutral-800 px-4 py-3"
        onpointerdown={startHeaderSwipe}
        onpointerup={endHeaderSwipe}
        onpointercancel={cancelHeaderSwipe}
      >
        <h2 class="ml-3 text-sm font-medium text-neutral-200 uppercase">{title}</h2>
        <button
          type="button"
          aria-label={`Close ${title}`}
          class="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-neutral-300 transition-colors hover:bg-neutral-800 focus-visible:ring-1 focus-visible:ring-white focus-visible:outline-none"
          onclick={onRequestClose}
        >
          <X size={18} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </header>

      <div
        bind:this={contentEl}
        class={`min-h-0 flex-1 ${bodyClass ?? 'overflow-y-auto overscroll-contain'}`}
        onscroll={updateScrollCue}
      >
        {@render children?.()}
      </div>

      {#if hasMoreBelow}
        <div
          aria-hidden="true"
          class="pointer-events-none absolute right-0 bottom-0 left-0 flex h-16 items-end justify-center bg-gradient-to-t from-neutral-950 via-neutral-950/90 to-transparent pb-2"
        >
          <span
            class="flex items-center gap-1 text-[0.65rem] tracking-[0.1em] text-neutral-400 uppercase"
          >
            Scroll for more
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              class="h-3.5 w-3.5"
            >
              <path d="m4 6 4 4 4-4" />
            </svg>
          </span>
        </div>
      {/if}
    </div>
  </div>
{/if}
