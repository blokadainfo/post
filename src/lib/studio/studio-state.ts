import { ASPECTS, type AspectKey } from '@lib/aspects';
import { TEMPLATES, getField, templateHas, type FieldKey, type TemplateDef } from '@lib/templates';

export type MobilePanel = 'input' | 'settings' | 'export' | null;

export type Slide = {
  id: string;
  previewRevision: number;
  templatePath: string;
  bgDataURL: string | null;
  paragraph: string;
  textSize: number;
  textSizeDirty: boolean;
  credit: string;
  darken: number;
  fileName: string;
};

export type StudioProject = {
  aspectKey: AspectKey;
  slides: Slide[];
  activeSlideId: string;
  generate2x: boolean;
};

export type StudioState = ReturnType<typeof createStudioState>;

const initialAspectKey: AspectKey = ASPECTS[1]?.key ?? ASPECTS[0].key;
let slideIdSequence = 1;

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function createStudioState() {
  const firstTemplatePath =
    TEMPLATES.find((template) => template.aspect === initialAspectKey)?.path ?? '';
  const firstSlide = createSlide(firstTemplatePath);

  return {
    project: {
      aspectKey: initialAspectKey,
      slides: [firstSlide],
      activeSlideId: firstSlide.id,
      generate2x: true,
    } satisfies StudioProject,
    isGenerating: false,
    pendingImageSrc: null as string | null,
    pendingFileName: '',
    pendingSlideId: null as string | null,
    cropDialogOpen: false,
    mobilePanel: null as MobilePanel,
    isMobileDrawerOpen: false,
    mobileDrawerCloseTimer: null as ReturnType<typeof setTimeout> | null,
  };
}

function createSlideId() {
  return `slide-${slideIdSequence++}`;
}

function createSlide(templatePath: string): Slide {
  const template = TEMPLATES.find((candidate) => candidate.path === templatePath);
  const textSize = getField(template, 'textSize');
  const shade = getField(template, 'shade');

  return {
    id: createSlideId(),
    previewRevision: 0,
    templatePath,
    bgDataURL: null,
    paragraph: '',
    textSize: textSize?.default ?? 48,
    textSizeDirty: false,
    credit: '',
    darken: shade?.default ?? 20,
    fileName: '',
  };
}

export function getActiveSlide(state: StudioState): Slide {
  const slide =
    state.project.slides.find((candidate) => candidate.id === state.project.activeSlideId) ??
    state.project.slides[0];
  if (!slide) throw new Error('A studio project must contain at least one slide.');
  return slide;
}

export function selectSlide(state: StudioState, id: string) {
  if (state.project.slides.some((slide) => slide.id === id)) {
    state.project.activeSlideId = id;
  }
}

export function touchSlide(slide: Slide) {
  slide.previewRevision += 1;
}

export function addSlide(state: StudioState) {
  const activeSlide = getActiveSlide(state);
  const slide = createSlide(activeSlide.templatePath);

  state.project.slides.push(slide);
  state.project.activeSlideId = slide.id;
  return slide.id;
}

export function removeSlide(state: StudioState, id = state.project.activeSlideId) {
  if (state.project.slides.length <= 1) return false;
  const index = state.project.slides.findIndex((slide) => slide.id === id);
  if (index < 0) return false;

  const [removed] = state.project.slides.splice(index, 1);
  if (!removed) return false;
  if (removed.id === state.project.activeSlideId) {
    const nextActiveSlide = state.project.slides[Math.max(0, index - 1)];
    if (nextActiveSlide) state.project.activeSlideId = nextActiveSlide.id;
  }
  return true;
}

export function reorderSlide(state: StudioState, id: string, toIndex: number) {
  const fromIndex = state.project.slides.findIndex((slide) => slide.id === id);
  if (fromIndex < 0) return false;

  const boundedIndex = clamp(toIndex, 0, state.project.slides.length - 1);
  if (boundedIndex === fromIndex) return true;

  const [slide] = state.project.slides.splice(fromIndex, 1);
  if (!slide) return false;
  state.project.slides.splice(boundedIndex, 0, slide);
  return true;
}

export function getTemplateOptions(state: StudioState) {
  return TEMPLATES.filter((template) => template.aspect === state.project.aspectKey);
}

export function getActiveTemplate(state: StudioState): TemplateDef | undefined {
  return getTemplateOptions(state).find(
    (template) => template.path === getActiveSlide(state).templatePath
  );
}

export function getActiveAspect(state: StudioState) {
  return ASPECTS.find((aspect) => aspect.key === state.project.aspectKey) ?? ASPECTS[0];
}

export function syncTemplateSelection(state: StudioState) {
  const templateOptions = getTemplateOptions(state);
  for (const slide of state.project.slides) {
    const belongs = templateOptions.some((template) => template.path === slide.templatePath);
    if (!belongs) {
      slide.templatePath = templateOptions[0]?.path ?? '';
      slide.textSizeDirty = false;
      touchSlide(slide);
    }
  }
}

export function hasField(state: StudioState, key: FieldKey) {
  return templateHas(getActiveTemplate(state), key);
}

export function fieldConfig<K extends FieldKey>(state: StudioState, key: K) {
  return getField(getActiveTemplate(state), key);
}

export function syncTextSize(state: StudioState) {
  const slide = getActiveSlide(state);
  const config = fieldConfig(state, 'textSize');
  if (!config) return;

  const min = config.min ?? 12;
  const max = config.max ?? 128;
  const fallback = config.default ?? 48;
  slide.textSize = slide.textSizeDirty
    ? clamp(slide.textSize, min, max)
    : clamp(fallback, min, max);
}

export function getMissingRequiredFields(slide: Slide) {
  const template = TEMPLATES.find((candidate) => candidate.path === slide.templatePath);
  if (!template) return ['Preset'];

  return template.fields.flatMap((field) => {
    if (!field.required) return [];
    if (field.key === 'bg' && !slide.bgDataURL) return [field.label ?? 'Background image'];
    if (field.key === 'paragraph' && !slide.paragraph.trim()) return [field.label ?? 'Paragraph'];
    if (field.key === 'credit' && !slide.credit.trim()) return [field.label ?? 'Credit'];
    return [];
  });
}

export function clearImage(state: StudioState) {
  const slide = getActiveSlide(state);
  slide.bgDataURL = null;
  slide.fileName = '';
  touchSlide(slide);
}

export function handleFiles(state: StudioState, files?: FileList | null) {
  const file = files?.[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    alert('Please choose an image file.');
    return;
  }

  if (file.size > 25 * 1024 * 1024) {
    alert('Max file size is 25MB.');
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    state.pendingFileName = file.name;
    state.pendingImageSrc = reader.result as string;
    state.pendingSlideId = state.project.activeSlideId;
    state.cropDialogOpen = true;
  };
  reader.readAsDataURL(file);
}

export function closeCropDialog(state: StudioState) {
  state.cropDialogOpen = false;
  state.pendingImageSrc = null;
  state.pendingFileName = '';
  state.pendingSlideId = null;
}

export function applyCroppedImage(state: StudioState, dataUrl: string) {
  const slide =
    state.project.slides.find((candidate) => candidate.id === state.pendingSlideId) ??
    getActiveSlide(state);
  slide.bgDataURL = dataUrl;
  slide.fileName = state.pendingFileName;
  touchSlide(slide);
  closeCropDialog(state);
}

export function clearMobileDrawerCloseTimer(state: StudioState) {
  if (state.mobileDrawerCloseTimer !== null) {
    clearTimeout(state.mobileDrawerCloseTimer);
    state.mobileDrawerCloseTimer = null;
  }
}

export function openMobilePanel(state: StudioState, panel: Exclude<MobilePanel, null>) {
  clearMobileDrawerCloseTimer(state);
  state.mobilePanel = panel;
  state.isMobileDrawerOpen = true;
}

export function closeMobilePanel(state: StudioState) {
  if (!state.mobilePanel) return;
  clearMobileDrawerCloseTimer(state);
  state.isMobileDrawerOpen = false;
  state.mobileDrawerCloseTimer = setTimeout(() => {
    state.mobilePanel = null;
    state.mobileDrawerCloseTimer = null;
  }, 200);
}

export function toggleMobilePanel(state: StudioState, panel: Exclude<MobilePanel, null>) {
  if (state.mobilePanel === panel && state.isMobileDrawerOpen) {
    closeMobilePanel(state);
    return;
  }

  openMobilePanel(state, panel);
}

export function handleAspectChange(state: StudioState, next: AspectKey) {
  if (state.project.aspectKey === next) return;

  state.project.aspectKey = next;
  const initialTemplatePath = TEMPLATES.find((template) => template.aspect === next)?.path ?? '';
  const firstSlide = createSlide(initialTemplatePath);
  state.project.slides = [firstSlide];
  state.project.activeSlideId = firstSlide.id;
  closeCropDialog(state);
}

export function handleTemplateChange(state: StudioState, next: string) {
  const slide = getActiveSlide(state);
  slide.templatePath = next;
  touchSlide(slide);
}

export function handleParagraphChange(state: StudioState, next: string) {
  const slide = getActiveSlide(state);
  slide.paragraph = next;
  touchSlide(slide);
}

export function handleCreditChange(state: StudioState, next: string) {
  const slide = getActiveSlide(state);
  slide.credit = next;
  touchSlide(slide);
}

export function handleDarkenChange(state: StudioState, next: number) {
  const slide = getActiveSlide(state);
  slide.darken = next;
  touchSlide(slide);
}

export function handleTextSizeChange(state: StudioState, next: number) {
  const slide = getActiveSlide(state);
  const config = fieldConfig(state, 'textSize');
  slide.textSize = clamp(next, config?.min ?? 12, config?.max ?? 128);
  slide.textSizeDirty = slide.textSize !== (config?.default ?? 48);
  touchSlide(slide);
}
