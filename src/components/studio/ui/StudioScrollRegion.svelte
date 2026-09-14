<script lang="ts">
  const {
    className = '',
    scrollable = true,
    children,
  } = $props<{
    className?: string;
    scrollable?: boolean;
    children?: import('svelte').Snippet;
  }>();
</script>

<div
  class={scrollable
    ? `app-scrollbar min-h-0 flex-1 overflow-visible min-[1101px]:overflow-y-auto ${className}`
    : `flex min-h-0 flex-1 flex-col overflow-hidden ${className}`}
>
  {@render children?.()}
</div>
