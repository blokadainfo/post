<script lang="ts">
  import { onDestroy } from 'svelte';
  import type { Slide } from '@lib/studio/studio-state';

  let { slide, active, number, width, height } = $props<{
    slide: Slide;
    active: boolean;
    number: number;
    width: number;
    height: number;
  }>();

  let frame = $state<HTMLIFrameElement | null>(null);
  let readyWindow = $state.raw<Window | null>(null);
  let settledRevision = $state(-1);
  let cached = $state<{ revision: number; url: string } | null>(null);
  let loadedUrl = $state('');
  const cachedUrl = $derived(cached?.revision === slide.previewRevision ? cached.url : '');
  const imageReady = $derived(!!cachedUrl && loadedUrl === cachedUrl);
  const payload = $derived({
    type: 'SET_DATA',
    slideId: slide.id,
    revision: slide.previewRevision,
    bgDataURL: slide.bgDataURL,
    paragraph: slide.paragraph,
    textSize: slide.textSize,
    credit: slide.credit,
    darken: slide.darken,
  });

  let loading = $state(true);
  let loadingSince = 0;
  let loadingTimer: number | undefined;
  let requestId = 0;
  const pending = new Map<
    number,
    {
      resolve: (blob: Blob) => void;
      reject: (error: Error) => void;
      timeout: number;
    }
  >();

  $effect(() => {
    const target = frame?.contentWindow;
    if (target && target === readyWindow) target.postMessage(payload, location.origin);
  });

  $effect(() => {
    // Start the loader for a new frame or background. Text edits update in place.
    void slide.bgDataURL;
    if (!frame) {
      readyWindow = null;
      settledRevision = -1;
      return;
    }
    loadingSince = Date.now();
    loading = true;
    return () => window.clearTimeout(loadingTimer);
  });

  function onMessage(event: MessageEvent) {
    const target = frame?.contentWindow;
    if (!target || event.source !== target || event.origin !== location.origin) return;
    const { type, id, revision, blob, error } = event.data ?? {};
    if (type === 'READY') {
      readyWindow = target;
    } else if (type === 'SETTLED' && revision === slide.previewRevision) {
      settledRevision = revision;
      window.clearTimeout(loadingTimer);
      loadingTimer = window.setTimeout(
        () => (loading = false),
        Math.max(0, 1000 - (Date.now() - loadingSince))
      );
    } else if (type === 'SNAPSHOT_RESULT' || type === 'SNAPSHOT_ERROR') {
      const request = pending.get(id);
      if (!request) return;
      pending.delete(id);
      window.clearTimeout(request.timeout);
      if (type === 'SNAPSHOT_RESULT' && blob?.size) request.resolve(blob);
      else request.reject(new Error(error || 'Snapshot returned no image.'));
    }
  }

  export async function snapshot(scale = 1): Promise<Blob> {
    const target = frame?.contentWindow;
    if (!target) throw new Error('Preview is unavailable.');
    if (readyWindow !== target) {
      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          window.removeEventListener('message', onReady);
          reject(new Error('Preview did not finish loading.'));
        }, 5000);
        function onReady(event: MessageEvent) {
          if (
            event.source !== target ||
            event.origin !== location.origin ||
            event.data?.type !== 'READY'
          )
            return;
          window.clearTimeout(timeout);
          window.removeEventListener('message', onReady);
          resolve();
        }
        window.addEventListener('message', onReady);
      });
    }
    if (frame?.contentWindow !== target) throw new Error('Preview changed during capture.');
    const { slideId, revision } = payload;
    target.postMessage(payload, location.origin);
    const id = ++requestId;
    return new Promise((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        pending.delete(id);
        reject(new Error('Snapshot generation timed out.'));
      }, 30000);
      pending.set(id, { resolve, reject, timeout });
      target.postMessage({ type: 'SNAPSHOT', id, slideId, revision, scale }, location.origin);
    });
  }

  $effect(() => {
    const revision = slide.previewRevision;
    if (
      active ||
      cachedUrl ||
      !readyWindow ||
      readyWindow !== frame?.contentWindow ||
      settledRevision !== revision
    )
      return;
    let cancelled = false;
    void snapshot(0.7)
      .then((blob) => {
        if (cancelled) return;
        if (cached) URL.revokeObjectURL(cached.url);
        cached = { revision, url: URL.createObjectURL(blob) };
      })
      .catch(() => {
        // The live frame remains visible if the thumbnail cannot be generated.
      });
    return () => {
      cancelled = true;
    };
  });

  onDestroy(() => {
    if (cached) URL.revokeObjectURL(cached.url);
    for (const request of pending.values()) {
      window.clearTimeout(request.timeout);
      request.reject(new Error('Preview was removed.'));
    }
    pending.clear();
  });
</script>

<svelte:window onmessage={onMessage} />

{#if active || !imageReady}
  <iframe
    bind:this={frame}
    title={`Slide ${number} live preview`}
    class="pointer-events-none absolute inset-0 h-full w-full border-0 bg-transparent"
    style:opacity={loading ? 0 : 1}
    src={slide.templatePath}
    {width}
    {height}
    tabindex="-1"
    scrolling="no"
  ></iframe>
{/if}
{#if cachedUrl && (!active || loading)}
  <img
    src={cachedUrl}
    alt={`Slide ${number} preview`}
    class="pointer-events-none absolute inset-0 h-full w-full object-fill"
    draggable="false"
    onload={(event) => (loadedUrl = event.currentTarget.currentSrc)}
  />
{/if}
{#if loading && !imageReady}
  <div
    class="pointer-events-none absolute inset-0 grid place-items-center bg-neutral-950 text-neutral-400"
    aria-live="polite"
  >
    <div class="h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white"></div>
    <span class="sr-only">Loading preview…</span>
  </div>
{/if}
