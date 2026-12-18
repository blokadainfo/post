<script lang="ts">
  import { untrack } from 'svelte';
  import SlidePreview from './SlidePreview.svelte';
  import PreviewStage from './PreviewStage.svelte';
  import PreviewSlideControls from './PreviewSlideControls.svelte';
  import PreviewToolbar from './PreviewToolbar.svelte';
  import { NATIVE_BY_KEY, type AspectKey } from '@lib/aspects';
  import type { Slide } from '@lib/studio/studio-state';
  import {
    buildPanZoomTransform,
    clampZoom,
    createPanZoomState,
    endPan,
    movePan,
    resetPan,
    startPan,
  } from '@lib/studio/pan-zoom';

  const {
    slides,
    activeSlideId,
    aspectKey,
    onSelectSlide,
    onMoveActiveSlide,
    onAddSlide,
    onRemoveSlide,
  } = $props<{
    slides: Slide[];
    activeSlideId: string;
    aspectKey: AspectKey;
    onSelectSlide: (id: string) => void;
    onMoveActiveSlide: (delta: number) => void;
    onAddSlide: () => void;
    onRemoveSlide: () => void;
  }>();

  const activeIndex = $derived(
    Math.max(
      0,
      slides.findIndex((slide) => slide.id === activeSlideId)
    )
  );
  const activeSlide = $derived(slides[activeIndex]!);
  const native = $derived(NATIVE_BY_KEY[aspectKey]);
  const slideGap = 64;
  const slideStep = $derived(native.w + slideGap);
  const stripWidth = $derived(slides.length * native.w + Math.max(0, slides.length - 1) * slideGap);

  let hostEl: HTMLDivElement | null = $state(null);
  const previews: Record<string, SlidePreview> = {};
  let toolbarEl: HTMLDivElement | null = $state(null);
  let footerEl: HTMLElement | null = $state(null);

  let lastSrc = '';
  $effect(() => {
    if (!activeSlide.templatePath || activeSlide.templatePath === lastSrc) return;
    lastSrc = activeSlide.templatePath;
    resetView();
  });

  $effect(() => {
    if (activeSlideId && slides.length > 0) {
      focusActiveSlide(fitScale * untrack(() => zoom));
    }
  });

  export function snapshot(scale = 1): Promise<Blob> {
    const preview = previews[activeSlideId];
    if (!preview) return Promise.reject(new Error('Preview is unavailable.'));
    return preview.snapshot(scale);
  }

  let fitScale = $state(1);
  let zoom = $state(1);
  let editOrder = $state(false);
  let pan = $state(createPanZoomState(-4));

  $effect(() => {
    if (slides.length <= 1) editOrder = false;
  });
  let touchMode: 'none' | 'pan' | 'pinch' = 'none';
  let activeTouchId: number | null = null;
  let pinchTouchIds: [number, number] | null = null;
  let pinchStartDistance = 0;
  let pinchStartZoom = 1;
  const horizontalInset = 24;
  const topInset = 24;
  const bottomInset = 24;
  const defaultOffsetY = -4;
  let ro: ResizeObserver | null = null;

  function recomputeScale() {
    if (!hostEl) return;
    const toolbarInset = toolbarEl ? toolbarEl.offsetHeight + 24 : 0;
    const footerInset = footerEl ? footerEl.offsetHeight + 24 : 0;
    const hostW = Math.max((hostEl.clientWidth || 1) - horizontalInset * 2, 1);
    const hostH = Math.max(
      (hostEl.clientHeight || 1) - (topInset + toolbarInset + footerInset + bottomInset),
      1
    );
    fitScale = Math.min(hostW / native.w, hostH / native.h, 1) * 0.9;
  }

  $effect(() => {
    ro?.disconnect();
    ro = new ResizeObserver(recomputeScale);
    if (hostEl) ro.observe(hostEl);
    if (toolbarEl) ro.observe(toolbarEl);
    if (footerEl) ro.observe(footerEl);
    queueMicrotask(recomputeScale);
    return () => ro?.disconnect();
  });

  $effect(() => {
    if (!native.w || !native.h) return;
    queueMicrotask(recomputeScale);
  });

  const renderScale = $derived(fitScale * zoom);
  const transform = $derived(buildPanZoomTransform(pan.panX, pan.panY, renderScale));

  function activeSlideOffset() {
    return (activeIndex - (slides.length - 1) / 2) * slideStep;
  }

  function focusActiveSlide(scale: number) {
    pan.panX = -activeSlideOffset() * scale;
    pan.panY = defaultOffsetY;
  }

  function adjustZoom(nextZoom: number) {
    const clampedZoom = clampZoom(nextZoom, 0.5, 4);
    const scaleDelta = fitScale * (clampedZoom - zoom);
    pan.panX -= activeSlideOffset() * scaleDelta;
    zoom = clampedZoom;
  }

  function resetView() {
    zoom = 1;
    resetPan(pan, defaultOffsetY);
    focusActiveSlide(fitScale);
  }

  function selectRelativeSlide(delta: number) {
    const slide = slides[activeIndex + delta];
    if (slide) onSelectSlide(slide.id);
  }

  function changeRelativeSlide(delta: number) {
    if (editOrder) {
      onMoveActiveSlide(delta);
      return;
    }
    selectRelativeSlide(delta);
  }

  function onWheel(event: WheelEvent) {
    event.preventDefault();
    adjustZoom(zoom + (event.deltaY < 0 ? 0.1 : -0.1));
  }

  function onPointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    startPan(pan, event, hostEl);
  }

  function onPointerMove(event: PointerEvent) {
    movePan(pan, event);
  }

  function onPointerUp(event: PointerEvent) {
    const distance = Math.hypot(event.clientX - pan.dragStartX, event.clientY - pan.dragStartY);
    if (pan.isDragging && distance < 5) {
      const target = document.elementFromPoint(event.clientX, event.clientY);
      const frame =
        target instanceof HTMLElement ? target.closest<HTMLElement>('[data-slide-id]') : null;
      if (frame?.dataset.slideId) onSelectSlide(frame.dataset.slideId);
    }
    endPan(pan, event, hostEl);
  }

  function isInteractivePreviewTarget(target: EventTarget | null) {
    return target instanceof HTMLElement && !!target.closest('button, a, input, select, textarea');
  }

  function findTouch(event: TouchEvent, id: number | null) {
    if (id === null) return null;
    return (
      Array.from(event.touches).find((touch) => touch.identifier === id) ??
      Array.from(event.changedTouches).find((touch) => touch.identifier === id) ??
      null
    );
  }

  function getDistance(a: Touch, b: Touch) {
    return Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
  }

  function beginTouchPan(touch: Touch) {
    touchMode = 'pan';
    activeTouchId = touch.identifier;
    pan.isDragging = true;
    pan.dragStartX = touch.clientX;
    pan.dragStartY = touch.clientY;
    pan.dragOriginX = pan.panX;
    pan.dragOriginY = pan.panY;
    pan.activePointerId = null;
  }

  function beginPinch(event: TouchEvent) {
    const [first, second] = Array.from(event.touches);
    if (!first || !second) return;
    touchMode = 'pinch';
    activeTouchId = null;
    pan.isDragging = false;
    pinchTouchIds = [first.identifier, second.identifier];
    pinchStartDistance = getDistance(first, second);
    pinchStartZoom = zoom;
  }

  function onTouchStart(event: TouchEvent) {
    if (isInteractivePreviewTarget(event.target)) return;
    if (event.touches.length >= 2) {
      event.preventDefault();
      beginPinch(event);
      return;
    }

    const target = event.target;
    if (target instanceof HTMLElement) {
      const frame = target.closest<HTMLElement>('[data-slide-id]');
      const slideId = frame?.dataset.slideId;
      if (slideId) {
        onSelectSlide(slideId);
        return;
      }
    }

    const touch = event.changedTouches[0];
    if (!touch) return;
    event.preventDefault();
    beginTouchPan(touch);
  }

  function onTouchMove(event: TouchEvent) {
    if (touchMode === 'pinch') {
      if (!pinchTouchIds) return;
      const first = findTouch(event, pinchTouchIds[0]);
      const second = findTouch(event, pinchTouchIds[1]);
      if (!first || !second || pinchStartDistance <= 0) return;
      event.preventDefault();
      adjustZoom(pinchStartZoom * (getDistance(first, second) / pinchStartDistance));
      return;
    }

    if (touchMode === 'pan') {
      const touch = findTouch(event, activeTouchId);
      if (!touch) return;
      event.preventDefault();
      pan.panX = pan.dragOriginX + touch.clientX - pan.dragStartX;
      pan.panY = pan.dragOriginY + touch.clientY - pan.dragStartY;
    }
  }

  function onTouchEnd(event: TouchEvent) {
    if (touchMode === 'pinch') {
      if (event.touches.length >= 2) {
        beginPinch(event);
        return;
      }

      if (event.touches.length === 1) {
        beginTouchPan(event.touches[0]);
        return;
      }
    }

    if (touchMode === 'pan') {
      const endedTouch = Array.from(event.changedTouches).some(
        (touch) => touch.identifier === activeTouchId
      );
      if (!endedTouch && event.touches.length > 0) return;
    }

    touchMode = 'none';
    activeTouchId = null;
    pinchTouchIds = null;
    pan.isDragging = false;
  }

</script>

<PreviewStage
  bind:bindHost={hostEl}
  isDragging={pan.isDragging}
  onwheel={onWheel}
  onpointerdown={onPointerDown}
  onpointermove={onPointerMove}
  onpointerup={onPointerUp}
  onpointerleave={onPointerUp}
  ontouchstart={onTouchStart}
  ontouchmove={onTouchMove}
  ontouchend={onTouchEnd}
  ontouchcancel={onTouchEnd}
>
  <PreviewToolbar
    bind:bindToolbar={toolbarEl}
    {zoom}
    onZoomOut={() => adjustZoom(zoom - 0.1)}
    onZoomIn={() => adjustZoom(zoom + 0.1)}
    onReset={resetView}
  />

  <PreviewSlideControls
    bind:bindFooter={footerEl}
    slideNumber={activeIndex + 1}
    slideCount={slides.length}
    onPrevious={() => changeRelativeSlide(-1)}
    onNext={() => changeRelativeSlide(1)}
    onAdd={onAddSlide}
    onRemove={onRemoveSlide}
    {editOrder}
    onToggleEditOrder={() => (editOrder = !editOrder)}
  />

  <div
    class="absolute top-1/2 left-1/2 origin-center"
    style={`width:${stripWidth}px;height:${native.h}px;transform:${transform};`}
  >
    {#each slides as slide, index (slide.id)}
      {@const isActive = slide.id === activeSlideId}
      <div
        class="absolute overflow-hidden shadow-2xl"
        style={`left:${index * slideStep}px;top:0;width:${native.w}px;height:${native.h}px;`}
        data-slide-id={slide.id}
        role={slides.length > 1 ? 'button' : undefined}
        tabindex={slides.length > 1 ? 0 : undefined}
        aria-label={slides.length > 1 ? `Select slide ${index + 1}` : undefined}
        aria-pressed={slides.length > 1 ? isActive : undefined}
        onclick={() => onSelectSlide(slide.id)}
        onkeydown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onSelectSlide(slide.id);
          }
        }}
      >
        {#if slide.templatePath}
          {#key slide.templatePath}
            <SlidePreview
              bind:this={previews[slide.id]}
              {slide}
              active={isActive}
              number={index + 1}
              width={native.w}
              height={native.h}
            />
          {/key}
        {/if}
        {#if slides.length > 1}
          <div class={`pointer-events-none absolute inset-0 ${isActive ? 'border-2 border-white' : 'border border-white/25'}`}></div>
          <span class={`pointer-events-none absolute bottom-3 left-3 rounded-md px-2 py-1 text-xs tabular-nums ${isActive ? 'bg-white text-black' : 'bg-black/75 text-white'}`}>
            {index + 1}
          </span>
        {/if}
      </div>
    {/each}
  </div>
</PreviewStage>
