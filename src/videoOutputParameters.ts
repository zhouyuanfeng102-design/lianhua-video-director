import type { VideoTaskApiConfig } from './types';
import type { ComfyVideoWorkflowPreset, VideoGenerationSource } from './videoGenerationTypes';
import { isLaoliVideoBuiltinProtocol } from './genericVideoApi';
import { getVideoApiModelParameterCapabilities } from './videoApiCapabilities';
import type { VideoApiParameterControl } from './videoApiCapabilityTypes';
import { effectiveComfyVideoParameterBindings } from './comfyuiVideo';
import { isReelBoxVideoApi, reelBoxVideoMode } from './reelBoxVideoApi';

/** Display-only API schema metadata; RunningHub keeps its existing wire values. */
export type VideoOutputParameterControl = Omit<VideoApiParameterControl, 'source'> & {
  source?: VideoApiParameterControl['source'] | 'builtin';
};

type ParameterPresentationApi = Pick<VideoTaskApiConfig, 'runningHubParameterControls' | 'runningHubMappedFields'>
  & Partial<Pick<VideoTaskApiConfig, 'provider' | 'model' | 'baseUrl' | 'endpoint' | 'statusEndpointTemplate' | 'requestTemplate' | 'parameterCapabilities' | 'rhWebFields'>>;

export const videoOutputParameterKeys = ['duration', 'aspect_ratio', 'resolution', 'steps', 'width', 'height'] as const;
export type VideoOutputParameterKey = typeof videoOutputParameterKeys[number];

/** Convenience suggestions only. Unknown upstream constraints remain unknown. */
export const videoOutputParameterCommonOptions: Partial<Record<VideoOutputParameterKey, readonly string[]>> = {
  duration: ['5', '10', '15', '20', '30'],
  aspect_ratio: ['16:9', '9:16', '1:1', '4:3', '3:4'],
  resolution: ['480p', '720p', '1080p'],
};

export const videoOutputParameterChoices = (key: VideoOutputParameterKey, control?: VideoOutputParameterControl, upstreamParameters = false): { options: string[]; common: boolean } => {
  const explicit = [...new Set(control?.options || [])].filter((option) => option !== '');
  if (explicit.length || !upstreamParameters || control?.restricted) return { options: explicit, common: false };
  const common = [...(videoOutputParameterCommonOptions[key] || [])];
  const options = control?.kind === 'number' ? common.filter((option) => {
    const value = Number(option);
    return Number.isFinite(value) && (control.min === undefined || value >= control.min) && (control.max === undefined || value <= control.max)
      && (control.step === undefined || control.step <= 0 || Math.abs((value - (control.min ?? 0)) / control.step - Math.round((value - (control.min ?? 0)) / control.step)) <= 1e-8);
  }) : common;
  return { options, common: options.length > 0 };
};

export const isVideoOutputParameterKey = (key: string): key is VideoOutputParameterKey =>
  (videoOutputParameterKeys as readonly string[]).includes(key);

/** Capabilities come from mappings or a proven seconds-input graph, never titles or override values. */
export const availableVideoParameterKeys = (
  source: VideoGenerationSource,
  api?: Pick<VideoTaskApiConfig, 'provider' | 'runningHubMappedFields' | 'requestTemplate'> & Partial<Pick<VideoTaskApiConfig, 'baseUrl' | 'endpoint' | 'model' | 'rhWebFields'>>,
  workflow?: Pick<ComfyVideoWorkflowPreset, 'mapping'> & Partial<Pick<ComfyVideoWorkflowPreset, 'workflowJson'>>,
): string[] => {
  if (source === 'comfyui') return workflow ? Object.keys(effectiveComfyVideoParameterBindings(workflow)) : [];
  if (source === 'runninghub-web' || api?.provider === 'rh_web') {
    const fields = api?.rhWebFields || [];
    return [...new Set(fields.flatMap((field) => field.bind === 'duration' || field.bind === 'aspect_ratio' || field.bind === 'megapixels' || field.bind === 'idea' ? [field.bind] : []))];
  }
  if (source === 'api' && api?.provider === 'rhtv_web') return ['duration', 'resolution'];
  if (source === 'api' && api?.provider === 'minimax_h3') return ['duration', 'aspect_ratio', 'resolution'];
  if (source === 'api' && isReelBoxVideoApi(api)) {
    const mode = reelBoxVideoMode(api?.model);
    if (mode === 'fixed' || mode === 'upscale') return [];
    return mode === 'easy' ? ['duration'] : ['duration', 'aspect_ratio'];
  }
  if (source === 'api' && api && isLaoliVideoBuiltinProtocol({ ...api, endpoint: api.endpoint || '' })) return ['duration', 'aspect_ratio', 'resolution'];
  if (source === 'runninghub' || api?.provider === 'runninghub' && Array.isArray(api.runningHubMappedFields)) return [...new Set(
    (api?.runningHubMappedFields || []).flatMap((field) => field.kind === 'parameter' && field.parameter ? [field.parameter] : []),
  )];
  if (api?.provider === 'runninghub') {
    // The older Video API template route has no mapping records. Expose only
    // placeholders that its existing expansion protocol will actually replace.
    const found = new Set<string>();
    const visit = (value: unknown) => {
      if (typeof value === 'string') {
        for (const match of value.matchAll(/\{\{(duration|aspect_ratio|resolution|steps|width|height|seed)\}\}/gu)) found.add(match[1]);
      } else if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === 'object') Object.values(value).forEach(visit);
    };
    try { visit(JSON.parse(api.requestTemplate || '{}')); } catch { /* A damaged template exposes no capabilities. */ }
    return [...found];
  }
  return !api?.provider || api.provider === 'generic' ? ['duration', 'aspect_ratio', 'resolution', 'seed'] : ['duration', 'resolution', 'seed'];
};

export const readVideoParameterText = (text: string): { value: Record<string, unknown>; issue: string } => {
  // Inspect number tokens before JSON.parse can round them. JSON strings (including
  // escaped quotes/backslashes and nested string values) are opaque and skipped.
  const tokens = text.matchAll(/"(?:\\[\s\S]|[^"\\])*"|(-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/gu);
  for (const token of tokens) {
    if (!token[1]) continue;
    const value = Number(token[1]);
    if (!Number.isFinite(value) || Number.isInteger(value) && !Number.isSafeInteger(value)) {
      return { value: {}, issue: '参数 JSON 含超出安全精度的数字。请按接口要求给长数加双引号改为字符串；原文本已保留，尚未提交。' };
    }
  }
  try {
    const parsed: unknown = JSON.parse(text.trim() ? text : '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('参数必须是 JSON 对象');
    return { value: parsed as Record<string, unknown>, issue: '' };
  } catch {
    return { value: {}, issue: '参数 JSON 不是有效对象，请先修正下方高级参数；原文本已保留。' };
  }
};

export const videoParameterInputText = (value: unknown): string =>
  value === undefined ? '' : typeof value === 'string' ? value : JSON.stringify(value);

/** Presentation comes from the selected connection (including frozen task snapshots). */
export const videoOutputParameterPresentation = (
  api?: ParameterPresentationApi,
  parameters: Record<string, unknown> = {},
): { controls: Record<string, VideoOutputParameterControl>; defaultValues: Record<string, unknown>; upstreamParameters: boolean } => {
  const controls: Record<string, VideoOutputParameterControl> = { ...api?.runningHubParameterControls };
  const defaultValues: Record<string, unknown> = {};
  const upstreamParameters = Boolean(api) && (!api?.provider || api.provider === 'generic') && !api?.runningHubMappedFields;
  if (api?.provider === 'minimax_h3') {
    controls.duration = { kind: 'number', min: api.model === 'MiniMax-H3-Max' ? 5 : 4, max: 15, step: 1 };
    controls.resolution = { kind: 'select', options: api.model === 'MiniMax-H3' || !api.model ? ['768P', '2K'] : ['480P', '768P'] };
    controls.aspect_ratio = { kind: 'select', options: ['adaptive', '16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] };
    Object.assign(defaultValues, { duration: 5, resolution: '768P', aspect_ratio: '16:9' });
  }
  if (upstreamParameters && api && isReelBoxVideoApi(api)) {
    const mode = reelBoxVideoMode(api.model);
    if (mode === 'reference' || mode === 'tail' || mode === 'easy') {
      controls.duration = { kind: 'select', options: mode === 'easy' ? ['4', '6', '8', '12', '15'] : ['4', '6', '8'], restricted: true, source: 'builtin' };
      defaultValues.duration = mode === 'easy' ? 15 : 8;
    } else if (mode === 'template') {
      controls.duration = { kind: 'number', min: 2, max: 15, step: 1, source: 'builtin' };
      defaultValues.duration = 8;
    }
    if (mode === 'reference' || mode === 'tail' || mode === 'template') {
      controls.aspect_ratio = { kind: 'select', options: ['16:9', '9:16', '1:1'], restricted: true, source: 'builtin' };
    }
  } else if (upstreamParameters && api) {
    const capabilities = getVideoApiModelParameterCapabilities(api);
    Object.assign(controls, capabilities?.controls);
    Object.assign(defaultValues, capabilities?.defaults);
  }
  for (const field of api?.rhWebFields || []) {
    if (field.bind !== 'duration' && field.bind !== 'aspect_ratio' && field.bind !== 'megapixels') continue;
    const key = field.bind === 'megapixels' ? 'resolution' : field.bind;
    if (defaultValues[key] === undefined && field.value !== '' && field.value !== undefined) defaultValues[key] = field.value;
    if (!controls[key] && field.options?.length) controls[key] = { kind: 'select', options: [...field.options] };
    else if (!controls[key] && field.kind === 'number') controls[key] = field.bind === 'megapixels' ? { kind: 'number', unit: 'MP' } : { kind: 'number' };
  }
  for (const field of api?.runningHubMappedFields || []) {
    if (field.kind !== 'parameter' || !field.parameter) continue;
    Object.defineProperty(defaultValues, field.parameter, { value: field.originalValue, enumerable: true });
    // Older snapshots have field names and defaults, but no UI metadata. Infer the
    // unit only; never borrow today's workflow ranges or change historical values.
    if (!controls[field.parameter] && /^(?:megapixels?|百万像素)$/iu.test(field.fieldName.replace(/[\s_-]+/gu, ''))) {
      Object.defineProperty(controls, field.parameter, { value: { kind: 'number', unit: 'MP' }, enumerable: true });
    }
    const control = controls[field.parameter];
    if (control?.optionLabels && control.optionLabelAspectRatio) {
      const aspect = api?.runningHubMappedFields?.find((entry) => entry.nodeId === field.nodeId && entry.kind === 'parameter'
        && entry.fieldName.toLowerCase().replace(/[\s_-]+/gu, '') === 'aspectratio');
      if (aspect?.parameter) {
        const ratio = (value: unknown) => typeof value === 'string' ? value.trim().match(/^(\d+)\s*:\s*(\d+)(?:\s|\(|$)/u)?.slice(1).join(':') : undefined;
        const effective = Object.prototype.hasOwnProperty.call(parameters, aspect.parameter) && parameters[aspect.parameter] !== undefined
          ? parameters[aspect.parameter] : aspect.originalValue;
        if (ratio(effective) !== ratio(control.optionLabelAspectRatio)) {
          const { optionLabels: _labels, ...withoutSizes } = control;
          controls[field.parameter] = withoutSizes;
        }
      }
    }
  }
  return { controls, defaultValues, upstreamParameters };
};

/** Request overrides are shown separately from the story's planned segment duration. */
export const videoOutputParameterSummary = (
  parameters: Record<string, unknown>,
  api?: ParameterPresentationApi,
): string => {
  const { controls } = videoOutputParameterPresentation(api, parameters);
  return videoOutputParameterKeys
  .filter((key) => Object.prototype.hasOwnProperty.call(parameters, key) && parameters[key] !== undefined)
  .map((key) => {
    const value = videoParameterInputText(parameters[key]);
    if (key === 'duration') return `请求时长 ${value} 秒`;
    if (key === 'steps') return `请求采样步数 ${value} 步`;
    const control = controls[key];
    if (control?.unit === 'MP') {
      const option = control.options?.find((entry) => entry === value || value.trim() !== '' && Number(entry) === Number(value)) ?? value;
      const size = control.optionLabels?.[option];
      return `请求像素 ${value} MP${size ? `（${size}）` : ''}`;
    }
    if (key === 'aspect_ratio') return `请求画面比例 ${value}`;
    if (key === 'resolution') return `请求分辨率 ${value}`;
    return `${key === 'width' ? '请求宽度' : '请求高度'} ${value} 像素`;
  }).join(' · ');
};

/** Edit only the requested key in the current JSON draft. Rendering never rewrites its bytes. */
export const changeVideoParameterText = (
  text: string,
  key: string,
  input: string,
): { text: string; value: Record<string, unknown>; issue: string } => {
  const parsed = readVideoParameterText(text);
  if (parsed.issue) return { ...parsed, text };
  if (['__proto__', 'prototype', 'constructor'].includes(key)) {
    return { ...parsed, text, issue: '此参数名不可用，原参数已保留。' };
  }
  const value = { ...parsed.value };
  if (!input.trim()) delete value[key];
  else if (key === 'resolution' || key === 'aspect_ratio') value[key] = input;
  else {
    let next: unknown = input;
    try {
      const candidate: unknown = JSON.parse(input);
      // Keep long numeric text exact. Do not introduce precision loss before the backend validates it.
      if (typeof candidate !== 'number' || Number.isFinite(candidate) && (!Number.isInteger(candidate) || Number.isSafeInteger(candidate))) next = candidate;
    } catch { /* Partial numeric input and custom values remain editable as text. */ }
    value[key] = next;
  }
  // No-op interactions must not invalidate a frozen batch retry's original-text baseline.
  if (JSON.stringify(value) === JSON.stringify(parsed.value)) return { text, value, issue: '' };
  return { text: JSON.stringify(value, null, 2), value, issue: '' };
};
