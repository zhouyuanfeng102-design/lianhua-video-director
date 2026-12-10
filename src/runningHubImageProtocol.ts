import { resolveRunningHubVideoFieldControl } from './runningHubVideoNodes';
import type { RunningHubVideoInputBinding, RunningHubVideoNodeInfo, RunningHubVideoWorkflow } from './runningHubVideoTypes';
import type { VideoTaskApiConfig } from './types';

export interface RunningHubVideoImageProtocol {
  imageCount?: RunningHubVideoInputBinding;
  imageCountSource?: 'explicit' | 'verified-app';
  /** Conservative guard where published image-count metadata does not describe sparse-slot behavior. */
  imageCountMode?: 'prefix';
  emptyImageValues: Array<'' | 'None' | 'example.png'>;
  verifiedProfile: boolean;
}

const keyOf = (binding: RunningHubVideoInputBinding) => JSON.stringify([binding.nodeId, binding.inputName]);
const knownImages = ['438', '435', '437', '439', '431', '429'];
const knownCount = { nodeId: '827', inputName: 'value' };
const knownAppId = '2104753059472990209';
const imageBatchAppId = '2103012816681041921';
const imageBatchImages = ['28', '273', '285', '436', '462', '463'];
const imageBatchPlaceholderIds = new Set(imageBatchImages.slice(1));
// API example 2128792802933874689 (2026-12-07) puts a real image file on every
// LoadImage input. Its widget also lists None. Submitting None reaches the
// internal GetImageSize node as a null image and RunningHub returns error 805.
const placeholderImageAppId = '2128792802933874689';
const placeholderImageNodes = ['51', '49', '50', '43', '19', '23', '199', '200', '201'];
const isCountValue = (value: unknown): boolean => (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0)
  || (typeof value === 'string' && /^\d+$/u.test(value.trim()) && Number.isSafeInteger(Number(value)));

/**
 * Resolve protocols once, while compiling a newly selected workflow. The exact
 * app profile was verified against its public input metadata and API example on
 * 2026-10-05: 827.value is “使用几张图”; all six LoadImage fields declare
 * example.png as the request default (the metadata also lists None as a UI
 * option). Sending literal None or an empty string to this graph reaches
 * BatchImagesNode as a None tensor, so unused slots keep example.png.
 * Frozen tasks never call this resolver and retain their submitted protocol.
 */
export const resolveRunningHubVideoImageProtocol = (workflow: RunningHubVideoWorkflow): RunningHubVideoImageProtocol => {
  let nodes: RunningHubVideoNodeInfo[] = [];
  try {
    const raw = JSON.parse(workflow.requestTemplate);
    if (Array.isArray(raw?.nodeInfoList)) nodes = raw.nodeInfoList.filter((node: unknown): node is RunningHubVideoNodeInfo => Boolean(node) && typeof node === 'object' && !Array.isArray(node));
  } catch { /* Invalid drafts stay inspectable; workflow validation reports JSON errors. */ }
  const matches = (binding: RunningHubVideoInputBinding) => nodes.filter((node) => node.nodeId === binding.nodeId && node.fieldName === binding.inputName);
  const countNodes = matches(knownCount);
  const imageKeys = new Set(workflow.mapping.images.map(keyOf));
  const verifiedProfile = workflow.runKind === 'ai-app' && workflow.remoteId.trim() === knownAppId
    && workflow.mapping.images.length === knownImages.length && imageKeys.size === knownImages.length
    && knownImages.every((nodeId, index) => {
      const binding = { nodeId, inputName: 'image' }; const found = matches(binding);
      return keyOf(workflow.mapping.images[index]) === keyOf(binding)
        && found.length === 1 && typeof found[0].fieldValue === 'string';
    }) && countNodes.length === 1 && isCountValue(countNodes[0].fieldValue);
  // The supplied API example for this separate AI app (2026-10-10) declares
  // example.png for its five optional image fields. Clearing those fields can
  // feed None into ImageBatchMulti. The first image has a selected sample file,
  // so its empty value is unknown. No image-count field is published here.
  const imageBatchProfile = workflow.runKind === 'ai-app' && workflow.remoteId.trim() === imageBatchAppId
    && workflow.mapping.images.length === imageBatchImages.length && imageKeys.size === imageBatchImages.length
    && imageBatchImages.every((nodeId, index) => {
      const binding = { nodeId, inputName: 'image' }; const found = matches(binding);
      return keyOf(workflow.mapping.images[index]) === keyOf(binding)
        && found.length === 1 && typeof found[0].fieldValue === 'string';
    });
  const placeholderImageProfile = workflow.runKind === 'ai-app' && workflow.remoteId.trim() === placeholderImageAppId
    && workflow.mapping.images.length === placeholderImageNodes.length && imageKeys.size === placeholderImageNodes.length
    && placeholderImageNodes.every((nodeId, index) => {
      const binding = { nodeId, inputName: 'image' }; const found = matches(binding);
      return keyOf(workflow.mapping.images[index]) === keyOf(binding)
        && found.length === 1 && typeof found[0].fieldValue === 'string';
    });
  const assigned = [...workflow.mapping.prompt, ...workflow.mapping.images, ...Object.values(workflow.mapping.parameters || {})];
  const availableKnownCount = verifiedProfile && !assigned.some((binding) => keyOf(binding) === keyOf(knownCount));
  const imageCount = workflow.mapping.imageCount ?? (workflow.mapping.imageCount !== null && availableKnownCount ? knownCount : undefined);
  const defaults = workflow.mapping.images.map((binding) => matches(binding)[0]?.fieldValue);
  const emptyImageValues = workflow.mapping.images.map((binding, index): '' | 'None' | 'example.png' => {
    const control = resolveRunningHubVideoFieldControl(workflow, binding)?.control;
    // RunningHub's published AI-app request keeps unused image inputs at the
    // app's own placeholder (currently example.png). Sending literal None or
    // an empty string reaches BatchImagesNode as a None tensor and reproduces
    // error 805; the web UI's cancel action restores this declared default.
    if (verifiedProfile || placeholderImageProfile) return 'example.png';
    if (imageBatchProfile && imageBatchPlaceholderIds.has(binding.nodeId)) return 'example.png';
    // example.png is the placeholder the published widget restores. None is
    // also listed on the same control, but it becomes a null image and
    // GetImageSize / BatchImagesNode then fail with error 805.
    if (control?.kind === 'select' && control.options?.includes('example.png')) return 'example.png';
    if (control?.kind === 'select' && control.options?.includes('None')) return 'None';
    if (defaults[index] === '' || defaults[index] === 'None') return defaults[index] as '' | 'None';
    // Retain existing templates' explicitly mapped peer convention; never use an
    // audio field or unmapped sample image to infer a no-image value.
    return workflow.mapping.images.some((other, peer) => other.inputName === binding.inputName && defaults[peer] === 'None') ? 'None' : '';
  });
  return { emptyImageValues, verifiedProfile, ...(imageCount ? {
    imageCount: { ...imageCount }, imageCountSource: workflow.mapping.imageCount ? 'explicit' as const : 'verified-app' as const,
    ...(verifiedProfile && keyOf(imageCount) === keyOf(knownCount) ? { imageCountMode: 'prefix' as const } : {}),
  } : {}) };
};

/**
 * Upgrade only an old, already frozen exact-app connection at the new-task
 * boundary. Before the placeholder fix, snapshots persisted None/'' for
 * unused image fields. Reusing such a failed task would otherwise submit the
 * same invalid payload even after the workflow editor was corrected. The
 * original snapshot is never rewritten; callers receive a shallow config copy
 * with only the exact app's documented optional slots carrying example.png.
 */
export const migrateRunningHubVideoApiImageProtocol = <T extends Omit<VideoTaskApiConfig, 'apiKey'>>(config: T): T => {
  if (config.provider !== 'runninghub' || !Array.isArray(config.runningHubMappedFields)) return config;
  const appId = config.runningHubAppId?.trim();
  let imageBatchProfile = false;
  let placeholderImageProfile = false;
  if (appId === imageBatchAppId || appId === placeholderImageAppId) {
    try {
      const matched = new URL(config.endpoint).pathname.replace(/\/+$/u, '') === `/openapi/v2/run/ai-app/${appId}`;
      imageBatchProfile = appId === imageBatchAppId && matched;
      placeholderImageProfile = appId === placeholderImageAppId && matched;
    } catch { return config; }
  }
  if (appId !== knownAppId && !imageBatchProfile && !placeholderImageProfile) return config;
  const expectedImages = placeholderImageProfile ? placeholderImageNodes : imageBatchProfile ? imageBatchImages : knownImages;
  const imageFields = config.runningHubMappedFields.filter((field) => field.kind === 'image');
  const exactProfile = imageFields.length === expectedImages.length && expectedImages.every((nodeId, index) => {
    const field = imageFields.find((candidate) => candidate.imageIndex === index);
    return field?.nodeId === nodeId && field.fieldName === 'image';
  });
  const needsPlaceholder = (field: typeof imageFields[number]) => field.kind === 'image'
    && (placeholderImageProfile || !imageBatchProfile || imageBatchPlaceholderIds.has(field.nodeId));
  if (!exactProfile || !imageFields.some((field) => needsPlaceholder(field) && field.emptyValue !== 'example.png')) return config;
  return {
    ...config,
    runningHubMappedFields: config.runningHubMappedFields.map((field) => needsPlaceholder(field) ? { ...field, emptyValue: 'example.png' as const } : field),
  } as T;
};
