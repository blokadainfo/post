import type { AspectKey } from './aspects';

export type FieldKey = 'bg' | 'paragraph' | 'textSize' | 'credit' | 'shade';

export type Field =
  | { key: 'bg'; type: 'image'; label?: string; required?: boolean }
  | {
      key: 'paragraph';
      type: 'textarea';
      label?: string;
      required?: boolean;
      rows?: number;
    }
  | {
      key: 'textSize';
      type: 'range';
      label?: string;
      required?: boolean;
      min?: number;
      max?: number;
      step?: number;
      default?: number;
    }
  | { key: 'credit'; type: 'text'; label?: string; required?: boolean }
  | {
      key: 'shade';
      type: 'range';
      label?: string;
      required?: boolean;
      min?: number;
      max?: number;
      step?: number;
      default?: number;
    };

export type TemplateDef = {
  name: string;
  path: string;
  category: TemplateCategory;
  aspect: AspectKey;
  fields: Field[];
};

export type TemplateCategory = 'Quick news overlays' | 'Regular news' | 'Breaking news';

const DEFAULTS = {
  labels: {
    bg: 'Background image',
    paragraph: 'Paragraph',
    textSize: 'Text size',
    credit: 'Picture source / credit',
    shade: 'Darken picture',
  },
  textSize: { min: 46, max: 128, step: 2 },
  shade: { min: 0, max: 100, step: 1, default: 20 },
};

const f = {
  bg(opt: Partial<Extract<Field, { key: 'bg' }>> = {}): Field {
    return {
      key: 'bg',
      type: 'image',
      label: DEFAULTS.labels.bg,
      required: false,
      ...opt,
    };
  },
  paragraph(opt: Partial<Extract<Field, { key: 'paragraph' }>> = {}): Field {
    return {
      key: 'paragraph',
      type: 'textarea',
      label: DEFAULTS.labels.paragraph,
      rows: 6,
      required: false, // todo: needs to be true, this is just a temporary fix so that ppl can just export imgs with overlay
      ...opt,
    };
  },
  textSize(opt: Partial<Extract<Field, { key: 'textSize' }>> = {}): Field {
    return {
      key: 'textSize',
      type: 'range',
      label: DEFAULTS.labels.textSize,
      ...DEFAULTS.textSize,
      ...opt,
    };
  },
  credit(opt: Partial<Extract<Field, { key: 'credit' }>> = {}): Field {
    return {
      key: 'credit',
      type: 'text',
      label: DEFAULTS.labels.credit,
      required: false,
      ...opt,
    };
  },
  shade(opt: Partial<Extract<Field, { key: 'shade' }>> = {}): Field {
    return {
      key: 'shade',
      type: 'range',
      label: DEFAULTS.labels.shade,
      ...DEFAULTS.shade,
      ...opt,
    };
  },
};

type TemplateInit = Omit<TemplateDef, 'aspect'>;

const RAW_TEMPLATES: TemplateInit[] = [
  {
    name: 'Text (Top)',
    path: '/templates/story/quick-news-text-up',
    category: 'Quick news overlays',
    fields: [f.textSize({ default: 64, max: 80 }), f.paragraph(), f.credit()],
  },
  {
    name: 'Text (Bottom)',
    path: '/templates/story/quick-news-text-down',
    category: 'Quick news overlays',
    fields: [f.textSize({ default: 64, max: 80 }), f.paragraph(), f.credit()],
  },
  {
    name: 'Blank',
    path: '/templates/story/quick-news-logo',
    category: 'Quick news overlays',
    fields: [f.credit()],
  },
  {
    name: 'Photo + Text (Top)',
    path: '/templates/portrait/text-upper',
    category: 'Regular news',
    fields: [f.bg(), f.shade(), f.textSize({ default: 46, max: 100 }), f.paragraph(), f.credit()],
  },
  {
    name: 'Photo + Text (Bottom)',
    path: '/templates/portrait/text-lower',
    category: 'Regular news',
    fields: [f.bg(), f.shade(), f.textSize({ default: 46 }), f.paragraph(), f.credit()],
  },
  {
    name: 'Photo + Text (Top)',
    path: '/templates/square/text-upper',
    category: 'Regular news',
    fields: [f.bg(), f.shade(), f.textSize({ default: 46, max: 100 }), f.paragraph(), f.credit()],
  },
  {
    name: 'Photo + Text (Bottom)',
    path: '/templates/square/text-lower',
    category: 'Regular news',
    fields: [f.bg(), f.shade(), f.textSize({ default: 46 }), f.paragraph(), f.credit()],
  },
  {
    name: 'Text',
    path: '/templates/story/news-white',
    category: 'Regular news',
    fields: [f.textSize({ default: 128 }), f.paragraph()],
  },
  {
    name: 'Photo + Text',
    path: '/templates/story/regular-news-image',
    category: 'Regular news',
    fields: [f.bg(), f.shade(), f.textSize({ default: 100 }), f.paragraph(), f.credit()],
  },
  {
    name: 'Text',
    path: '/templates/story/breaking-news-red',
    category: 'Breaking news',
    fields: [f.textSize({ default: 128 }), f.paragraph()],
  },
  {
    name: 'Text (Alt)',
    path: '/templates/story/breaking-news',
    category: 'Breaking news',
    fields: [f.textSize({ default: 128 }), f.paragraph()],
  },
];

function deriveAspect(path: string): AspectKey {
  if (path.includes('/portrait/')) return 'portrait';
  if (path.includes('/square/')) return 'square';
  if (path.includes('/story/')) return 'story';

  return 'portrait';
}

export const TEMPLATES: TemplateDef[] = RAW_TEMPLATES.map((t) => ({
  ...t,
  aspect: deriveAspect(t.path),
}));

export function templateHas(t: TemplateDef | undefined, key: FieldKey) {
  return !!t?.fields.some((f) => f.key === key);
}

export function getField<T extends FieldKey>(
  t: TemplateDef | undefined,
  key: T
): Extract<Field, { key: T }> | undefined {
  return t?.fields.find((f): f is Extract<Field, { key: T }> => f.key === key);
}
