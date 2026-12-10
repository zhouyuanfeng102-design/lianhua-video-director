import type { ReferenceRole } from './types';
import type { VideoImageReference } from './videoGenerationTypes';
import { getVideoApiImageCapacity } from './videoImageCapacity';
import { videoReferenceSlotIndex, type VideoReferenceSelection } from './videoReferenceSlots';
import { mappedVideoImageRoles, type VideoReferenceUsageContext } from './videoReferenceUsage';
import type { VideoSceneReferenceGroup } from './videoSceneReferenceCandidates';

type SceneSlotContext = VideoReferenceUsageContext & { parameters?: Readonly<Record<string, unknown>> };

function sceneReferenceCapacity(context: SceneSlotContext): number {
  const mapped = mappedVideoImageRoles(context);
  if (mapped) return mapped.length;
  const api = context.backend === 'api' ? context.api : undefined;
  if (!api) return 0;
  if (api.provider === 'rhtv_web') return (context.parameters?.rhtv_mode || api.rhtvMode || 'reference') === 'reference' ? 9 : 0;
  if (api.provider === 'rh_web') return api.rhWebFields?.filter((field) => field.bind === 'image').length || 0;
  const capacity = getVideoApiImageCapacity(api);
  return capacity && capacity.source !== 'presets' ? capacity.maxCount : 0;
}

const permitsScene = (role?: ReferenceRole) => !role || role === 'scene' || role === 'general' || role === 'unknown';

/** Offset is the physical prefix reserved for continuity. Selection indices
 * and per-segment role memory are always relative to the editable slots. */
export function selectVideoSceneReference(
  selection: VideoReferenceSelection, assetId: string, context: SceneSlotContext, offset = 0, replaceAssetId?: string,
): VideoReferenceSelection {
  if (selection.references.some((reference) => reference.assetId === assetId)) return selection;
  const mapped = mappedVideoImageRoles(context);
  const capacity = sceneReferenceCapacity(context) - offset;
  const available = (slot: number, occupiedRole?: ReferenceRole) => {
    const purpose = selection.referenceSlotRoles?.[slot] || occupiedRole;
    // Web app fields only declare an image input; its purpose is supplied by the segment.
    if (context.api?.provider === 'rh_web' && purpose !== 'scene' && purpose !== 'general') return false;
    return slot >= 0 && slot < capacity && permitsScene(mapped?.[slot + offset]) && permitsScene(purpose);
  };
  const previous = selection.references.findIndex((reference) => reference.assetId === replaceAssetId && reference.role === 'scene');
  if (replaceAssetId !== undefined) {
    if (previous < 0 || !available(videoReferenceSlotIndex(selection.references[previous], previous), 'scene')) return selection;
    // Transport copies and subject overrides belong to the old pixels.
    return { ...selection, references: selection.references.map((reference, index) => index === previous
      ? { assetId, role: 'scene', ...(reference.slotIndex !== undefined ? { slotIndex: reference.slotIndex } : {}) } : reference) };
  }

  const occupied = new Set(selection.references.map(videoReferenceSlotIndex));
  let slot = -1;
  for (let index = 0; index < capacity; index++) {
    if (occupied.has(index) || !available(index)) continue;
    if (slot < 0) slot = index;
    if (selection.referenceSlotRoles?.[index] === 'scene' || mapped?.[index + offset] === 'scene') { slot = index; break; }
  }
  if (slot < 0) return selection;
  const roles = [...(selection.referenceSlotRoles || [])];
  roles[slot] = 'scene';
  const references = selection.references.map((reference, index): VideoImageReference => ({
    ...reference, slotIndex: videoReferenceSlotIndex(reference, index),
  }));
  const insertion = references.findIndex((reference) => reference.slotIndex! > slot);
  references.splice(insertion < 0 ? references.length : insertion, 0, { assetId, role: 'scene', slotIndex: slot });
  return { referenceSlotRoles: roles, references: references.map((reference, index) => {
    if (reference.slotIndex !== index) return reference;
    const { slotIndex: _index, ...dense } = reference;
    return dense;
  }) };
}

export function addDefaultVideoSceneReferences(
  selection: VideoReferenceSelection, groups: readonly VideoSceneReferenceGroup[], context: SceneSlotContext,
): VideoReferenceSelection {
  let result = selection;
  for (const group of groups) {
    if (!group.confirmed && !group.explicitAssetIds.length) continue;
    const covered = result.references.some((reference) => reference.role === 'scene' && group.assetIds.includes(reference.assetId));
    if (covered && !group.explicitAssetIds.length) continue;
    const ids = group.explicitAssetIds.length ? group.explicitAssetIds : group.assetIds.length === 1 ? group.assetIds : [];
    for (const id of ids) result = selectVideoSceneReference(result, id, context);
  }
  return result;
}
