<script lang="ts">
  import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Plus from '@lucide/svelte/icons/plus';
  import Trash2 from '@lucide/svelte/icons/trash-2';

  let {
    slideNumber,
    slideCount,
    onPrevious,
    onNext,
    onAdd,
    onRemove,
    editOrder,
    onToggleEditOrder,
    bindFooter = $bindable<HTMLElement | null>(null),
  } = $props<{
    slideNumber: number;
    slideCount: number;
    onPrevious: () => void;
    onNext: () => void;
    onAdd: () => void;
    onRemove: () => void;
    editOrder: boolean;
    onToggleEditOrder: () => void;
    bindFooter?: HTMLElement | null;
  }>();

  const buttonClass =
    'inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-[0.7rem] border border-neutral-700 bg-black/80 backdrop-blur-[10px] focus-visible:border-white focus-visible:ring-1 focus-visible:ring-white focus-visible:outline-none focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-40';
</script>

<footer
  bind:this={bindFooter}
  class="absolute right-4 bottom-4 left-4 z-20 flex items-center justify-between text-neutral-300"
  aria-label="Slide controls"
>
  {#if slideCount > 1}
    <div class="flex items-center gap-2 text-[0.82rem] text-neutral-400">
      <button
        type="button"
        aria-label={editOrder ? 'Move current slide left' : 'Previous slide'}
        title={editOrder ? 'Move current slide left' : 'Previous slide'}
        class={`${buttonClass} text-neutral-200`}
        disabled={slideNumber <= 1}
        onclick={onPrevious}
        onpointerdown={(event) => event.stopPropagation()}
      >
        <ChevronLeft size={17} strokeWidth={1.8} aria-hidden="true" />
      </button>
      <span class="min-w-10 text-center tabular-nums">{slideNumber} / {slideCount}</span>
      <button
        type="button"
        aria-label={editOrder ? 'Move current slide right' : 'Next slide'}
        title={editOrder ? 'Move current slide right' : 'Next slide'}
        class={`${buttonClass} text-neutral-200`}
        disabled={slideNumber >= slideCount}
        onclick={onNext}
        onpointerdown={(event) => event.stopPropagation()}
      >
        <ChevronRight size={17} strokeWidth={1.8} aria-hidden="true" />
      </button>
    </div>
  {/if}

  <div class="ml-auto flex items-center gap-2">
    {#if slideCount > 1}
      <button
        type="button"
        aria-label="Remove current slide"
        title="Remove current slide"
        class={`${buttonClass} text-neutral-200`}
        onclick={onRemove}
        onpointerdown={(event) => event.stopPropagation()}
      >
        <Trash2 size={16} strokeWidth={1.8} aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label={editOrder ? 'Stop editing slide order' : 'Edit slide order'}
        aria-pressed={editOrder}
        title={editOrder ? 'Stop editing slide order' : 'Edit slide order'}
        class={`${buttonClass} ${editOrder ? 'border-neutral-300 bg-neutral-200 text-black/80' : 'text-neutral-200'}`}
        onclick={onToggleEditOrder}
        onpointerdown={(event) => event.stopPropagation()}
      >
        <ArrowLeftRight size={17} strokeWidth={1.8} aria-hidden="true" />
      </button>
    {/if}
    <button
      type="button"
      aria-label="Add slide"
      title="Add slide"
      class={`${buttonClass} text-neutral-200`}
      onclick={onAdd}
      onpointerdown={(event) => event.stopPropagation()}
    >
      <Plus size={17} strokeWidth={1.8} aria-hidden="true" />
    </button>
  </div>
</footer>
