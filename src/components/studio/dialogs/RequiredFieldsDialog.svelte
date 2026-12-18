<script lang="ts">
  type RequiredFieldIssue = { slideId: string; slideNumber: number; fields: string[] };

  const { open, issues, onClose, onEditSlide } = $props<{
    open: boolean;
    issues: RequiredFieldIssue[];
    onClose: () => void;
    onEditSlide: (slideId: string) => void;
  }>();
</script>

{#if open}
  <div class="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 p-3 sm:p-4">
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="required-fields-title"
      class="flex max-h-[calc(100svh-1.5rem)] w-full max-w-xl flex-col gap-4 overflow-hidden rounded-[1.25rem] border border-neutral-800 bg-neutral-950 p-4 text-neutral-100 shadow-2xl sm:gap-5 sm:p-5"
    >
      <div class="space-y-1">
        <h2 id="required-fields-title" class="m-0 text-lg font-semibold">Complete required fields</h2>
        <p class="m-0 text-sm text-neutral-400">
          Add the required information to the focused slide before exporting.
        </p>
      </div>

      <div class="min-h-0 space-y-3 overflow-y-auto pr-1">
        {#each issues as issue (issue.slideId)}
          <div class="flex items-start justify-between gap-4 rounded-[0.9rem] border border-neutral-800 bg-black/40 p-3">
            <div>
              <h3 class="m-0 text-sm font-medium">Slide {issue.slideNumber}</h3>
              <p class="m-0 mt-1 text-sm text-neutral-400">Missing: {issue.fields.join(', ')}</p>
            </div>
            <button
              type="button"
              class="shrink-0 cursor-pointer rounded-[0.75rem] border border-neutral-700 px-3 py-2 text-sm text-neutral-100 hover:border-neutral-500"
              onclick={() => onEditSlide(issue.slideId)}
            >
              Back to editor
            </button>
          </div>
        {/each}
      </div>

      <div class="flex justify-end">
        <button
          type="button"
          class="cursor-pointer rounded-[0.75rem] border border-neutral-700 px-4 py-2 text-sm text-neutral-100 hover:border-neutral-500"
          onclick={onClose}
        >
          Close
        </button>
      </div>
    </div>
  </div>
{/if}
