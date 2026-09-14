<script lang="ts">
  import ImageCropDialog from '../dialogs/ImageCropDialog.svelte';
  import SpellcheckReviewDialog from '../dialogs/SpellcheckReviewDialog.svelte';
  import PreviewFrame from '../preview/PreviewFrame.svelte';
  import ExportSidebarContent from '../sidebars/ExportSidebarContent.svelte';
  import PresetSidebarContent from '../sidebars/PresetSidebarContent.svelte';
  import SettingsSidebarContent from '../sidebars/SettingsSidebarContent.svelte';
  import StudioDrawer from '../ui/StudioDrawer.svelte';
  import StudioMobileDialog from '../ui/StudioMobileDialog.svelte';
  import StudioSidebar from '../ui/StudioSidebar.svelte';
  import {
    buildExportSidebarProps,
    buildPresetSidebarProps,
    buildSettingsSidebarProps,
  } from '@lib/studio/studio-presenters';
  import {
    applyCroppedImage,
    closeCropDialog,
    closeMobilePanel,
    createStudioState,
    getActiveAspect,
    hasField,
    syncTemplateSelection,
    syncTextSize,
    toggleMobilePanel,
  } from '@lib/studio/studio-state';
  import { normalizeSerbianQuotationMarks } from '@lib/spellcheck/quotes';
  import type { SpellcheckIssue } from '@lib/spellcheck/serbian';

  let studio = $state(createStudioState());
  const activeAspect = $derived(getActiveAspect(studio));

  $effect(() => {
    syncTemplateSelection(studio);
  });

  $effect(() => {
    syncTextSize(studio);
  });

  type PreviewFrameHandle = { snapshot: (scale?: number) => Promise<Blob> };
  let previewRef: PreviewFrameHandle | null = null;
  let spellcheckReviewOpen = $state(false);
  let spellcheckIssues = $state<SpellcheckIssue[]>([]);
  let spellcheckApproved = $state(false);
  let approvedParagraph = '';

  async function onGenerate() {
    const shouldCheckSpelling = !spellcheckApproved || approvedParagraph !== studio.paragraph;

    if (shouldCheckSpelling) {
      studio.isGenerating = true;
      try {
        const { checkSerbianLatinText } = await import('@lib/spellcheck/serbian');
        studio.paragraph = normalizeSerbianQuotationMarks(studio.paragraph);
        const issues = await checkSerbianLatinText(studio.paragraph);
        if (issues.length) {
          spellcheckIssues = issues;
          spellcheckReviewOpen = true;
          return;
        }
      } catch (error) {
        console.error(
          'Spellcheck failed. Export was stopped so the text is not skipped by accident.',
          error
        );
        return;
      } finally {
        studio.isGenerating = false;
      }
    }

    spellcheckApproved = false;
    approvedParagraph = '';
    await exportSnapshot();
  }

  async function exportSnapshot() {
    if (!previewRef) return;
    studio.isGenerating = true;

    try {
      const blob = await previewRef.snapshot(studio.generate2x ? 2 : 1);
      downloadBlob(blob, buildFilename());
    } catch (error) {
      console.error('Snapshot failed', error);
    } finally {
      studio.isGenerating = false;
    }
  }

  function cancelSpellcheckReview() {
    spellcheckReviewOpen = false;
    spellcheckIssues = [];
  }

  function syncSpellcheckReview(paragraph: string, issues: SpellcheckIssue[]) {
    studio.paragraph = paragraph;
    spellcheckIssues = issues;
  }

  function continueAfterSpellcheckReview(paragraph: string) {
    spellcheckReviewOpen = false;
    studio.paragraph = paragraph;
    spellcheckApproved = true;
    approvedParagraph = paragraph;
    void onGenerate();
  }

  function buildFilename() {
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const MM = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return `post-${yy}${MM}${dd}${hh}${mm}${ss}.png`;
  }

  function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const presetSidebarProps = $derived(buildPresetSidebarProps(studio));
  const settingsSidebarProps = $derived(buildSettingsSidebarProps(studio, onGenerate));
  const exportSidebarProps = $derived(buildExportSidebarProps(studio, onGenerate));
</script>

<div
  class="min-h-svh select-none max-[1100px]:flex max-[1100px]:flex-col max-[1100px]:overflow-hidden"
>
  <div
    class="min-h-svh max-[1100px]:flex max-[1100px]:min-h-0 max-[1100px]:flex-1 max-[1100px]:flex-col"
  >
    <StudioSidebar side="left">
      <PresetSidebarContent {...presetSidebarProps} />
    </StudioSidebar>

    <section
      class="mx-[320px] flex min-h-svh min-w-0 flex-col border-x border-neutral-800 bg-neutral-900/80 text-neutral-200 backdrop-blur-[12px] max-[1100px]:m-0 max-[1100px]:min-h-0 max-[1100px]:flex-1"
    >
      <PreviewFrame
        bind:this={previewRef}
        templatePath={studio.templatePath}
        bgDataURL={studio.bgDataURL}
        paragraph={studio.paragraph}
        textSize={studio.textSize}
        credit={studio.credit}
        aspectKey={studio.aspectKey}
        darken={hasField(studio, 'shade') ? studio.darken : 0}
      />
    </section>

    <StudioSidebar side="right">
      <SettingsSidebarContent {...settingsSidebarProps} />
    </StudioSidebar>
  </div>

  <StudioMobileDialog
    open={studio.isMobileDrawerOpen && studio.mobilePanel !== 'export'}
    title={studio.mobilePanel === 'input' ? 'Preset' : 'Settings'}
    bodyClass={studio.mobilePanel === 'input' ? 'overflow-hidden' : undefined}
    onRequestClose={() => closeMobilePanel(studio)}
  >
    {#if studio.mobilePanel === 'input'}
      <PresetSidebarContent
        {...presetSidebarProps}
        showHeader={false}
        expandedPresetChoice={true}
      />
    {:else if studio.mobilePanel === 'settings'}
      <SettingsSidebarContent {...settingsSidebarProps} showExport={false} showHeader={false} />
    {/if}
  </StudioMobileDialog>

  <StudioDrawer
    open={studio.isMobileDrawerOpen && studio.mobilePanel === 'export'}
    onRequestClose={() => closeMobilePanel(studio)}
  >
    <ExportSidebarContent {...exportSidebarProps} />
  </StudioDrawer>

  <nav
    class="relative z-[60] grid shrink-0 grid-cols-3 gap-3 border-t border-neutral-800 bg-black/95 p-3 backdrop-blur-[16px] min-[1101px]:hidden"
  >
    <button
      type="button"
      class={`cursor-pointer rounded-[0.9rem] border border-neutral-700 bg-neutral-900 px-4 py-4 text-sm tracking-[0.08em] text-neutral-200 uppercase ${studio.mobilePanel === 'input' && studio.isMobileDrawerOpen ? 'border-neutral-400 bg-neutral-100' : ''}`}
      onclick={() => toggleMobilePanel(studio, 'input')}
    >
      Preset
    </button>
    <button
      type="button"
      class={`cursor-pointer rounded-[0.9rem] border border-neutral-700 bg-neutral-900 px-4 py-4 text-sm tracking-[0.08em] text-neutral-200 uppercase ${studio.mobilePanel === 'settings' && studio.isMobileDrawerOpen ? 'border-neutral-400 bg-neutral-100' : ''}`}
      onclick={() => toggleMobilePanel(studio, 'settings')}
    >
      Settings
    </button>
    <button
      type="button"
      class={`cursor-pointer rounded-[0.9rem] border border-neutral-700 bg-neutral-900 px-4 py-4 text-sm tracking-[0.08em] text-neutral-200 uppercase ${studio.mobilePanel === 'export' && studio.isMobileDrawerOpen ? 'border-neutral-400 bg-neutral-100' : ''}`}
      onclick={() => toggleMobilePanel(studio, 'export')}
    >
      Export
    </button>
  </nav>
</div>

<ImageCropDialog
  open={studio.cropDialogOpen}
  imageSrc={studio.pendingImageSrc}
  aspectSize={activeAspect.size}
  onCancel={() => closeCropDialog(studio)}
  onConfirm={(dataUrl) => applyCroppedImage(studio, dataUrl)}
/>

<SpellcheckReviewDialog
  open={spellcheckReviewOpen}
  paragraph={studio.paragraph}
  issues={spellcheckIssues}
  onCancel={cancelSpellcheckReview}
  onReviewChange={syncSpellcheckReview}
  onContinue={continueAfterSpellcheckReview}
/>
