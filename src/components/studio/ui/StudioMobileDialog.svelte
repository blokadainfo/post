<script lang="ts">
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
        class="flex shrink-0 items-center justify-between border-b border-neutral-800 px-4 py-3"
      >
        <h2 class="text-[0.72rem] tracking-[0.08em] text-neutral-400 uppercase">{title}</h2>
        <button
          type="button"
          class="cursor-pointer rounded-lg px-3 py-1.5 text-xs tracking-[0.08em] text-neutral-300 uppercase transition-colors hover:bg-neutral-800 focus-visible:ring-1 focus-visible:ring-white focus-visible:outline-none"
          onclick={onRequestClose}
        >
          Close
        </button>
      </header>

      <div
        bind:this={contentEl}
        class={`app-scrollbar min-h-0 flex-1 ${bodyClass ?? 'overflow-y-auto overscroll-contain'}`}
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
