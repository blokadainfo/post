import { ASPECTS } from '@lib/aspects';
import {
  clearImage,
  fieldConfig,
  handleCreditChange,
  handleDarkenChange,
  handleParagraphChange,
  getActiveSlide,
  getActiveTemplate,
  getTemplateOptions,
  handleAspectChange,
  handleFiles,
  handleTemplateChange,
  handleTextSizeChange,
  hasField,
  type StudioState,
} from './studio-state';

function buildExportState(state: StudioState, onGenerate: () => void) {
  const activeTemplate = getActiveTemplate(state);

  return {
    activeTemplate,
    generate2x: state.project.generate2x,
    onToggleResolution: () => (state.project.generate2x = !state.project.generate2x),
    onGenerate,
    generateDisabled: !activeTemplate || state.isGenerating,
    isGenerating: state.isGenerating,
  };
}

export function buildPresetSidebarProps(state: StudioState) {
  const slide = getActiveSlide(state);
  return {
    title: 'Preset',
    aspects: ASPECTS,
    aspectKey: state.project.aspectKey,
    onAspectChange: (next: (typeof ASPECTS)[number]['key']) => handleAspectChange(state, next),
    templatePath: slide.templatePath,
    templateOptions: getTemplateOptions(state),
    onTemplateChange: (next: string) => handleTemplateChange(state, next),
  };
}

export function buildSettingsSidebarProps(state: StudioState, onGenerate: () => void) {
  const exportState = buildExportState(state, onGenerate);
  const slide = getActiveSlide(state);

  return {
    activeTemplate: exportState.activeTemplate,
    hasField: (key: Parameters<typeof hasField>[1]) => hasField(state, key),
    fieldConfig: <K extends Parameters<typeof fieldConfig>[1]>(key: K) => fieldConfig(state, key),
    imageEnabled: hasField(state, 'bg'),
    imageLabel: fieldConfig(state, 'bg')?.label ?? 'Background image',
    fileName: slide.fileName,
    hasImage: !!slide.bgDataURL,
    onFiles: (files?: FileList | null) => handleFiles(state, files),
    onClearImage: () => clearImage(state),
    paragraph: slide.paragraph,
    credit: slide.credit,
    textSize: slide.textSize,
    darken: slide.darken,
    onParagraph: (value: string) => handleParagraphChange(state, value),
    onCredit: (value: string) => handleCreditChange(state, value),
    onTextSize: (value: number) => handleTextSizeChange(state, value),
    onDarken: (value: number) => handleDarkenChange(state, value),
    generate2x: exportState.generate2x,
    onToggleResolution: exportState.onToggleResolution,
    onGenerate: exportState.onGenerate,
    generateDisabled: exportState.generateDisabled,
    isGenerating: exportState.isGenerating,
  };
}

export function buildExportSidebarProps(state: StudioState, onGenerate: () => void) {
  return buildExportState(state, onGenerate);
}
