<script lang="ts">
  import type { AspectKey } from '@lib/aspects';
  import AspectSelector from '../controls/AspectSelector.svelte';
  import PresetSelect from '../controls/PresetSelect.svelte';
  import StudioPanel from '../ui/StudioPanel.svelte';
  import StudioScrollRegion from '../ui/StudioScrollRegion.svelte';

  const {
    title,
    aspects,
    aspectKey,
    onAspectChange,
    templatePath,
    templateOptions,
    onTemplateChange,
    showHeader = true,
    expandedPresetChoice = false,
  } = $props<{
    title: string;
    aspects: readonly { key: AspectKey; label: string }[];
    aspectKey: AspectKey;
    onAspectChange: (next: AspectKey) => void;
    templatePath: string;
    templateOptions: { path: string; name: string; category: string }[];
    onTemplateChange: (value: string) => void;
    showHeader?: boolean;
    expandedPresetChoice?: boolean;
  }>();
</script>

<StudioPanel
  title={showHeader ? title : undefined}
  bodyClass={expandedPresetChoice
    ? 'min-h-0 flex-1 overflow-hidden'
    : 'flex-1 overflow-y-auto overflow-x-visible min-[1101px]:overflow-hidden'}
  bodyPaddingClass={expandedPresetChoice ? 'px-4 pt-4' : undefined}
  className={expandedPresetChoice ? 'h-full' : undefined}
>
  <AspectSelector {aspects} value={aspectKey} onChange={onAspectChange} />

  <StudioScrollRegion className="px-1" scrollable={!expandedPresetChoice}>
    <PresetSelect
      label="Preset choice"
      value={templatePath}
      options={templateOptions}
      onChange={onTemplateChange}
      expanded={expandedPresetChoice}
    />
  </StudioScrollRegion>
</StudioPanel>
