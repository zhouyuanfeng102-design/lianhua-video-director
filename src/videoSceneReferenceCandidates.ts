import { createAssetReferenceOwnerLookup } from './assetCharacterBinding';
import { isUsableStoryboardReferenceAsset } from './storyboardImages';
import type { Project, ReferenceAsset, Scene, Storyboard } from './types';

export interface VideoSceneReferenceGroup {
  locationId: string;
  name: string;
  shotIndexes: number[];
  confirmed: boolean;
  assetIds: string[];
  explicitAssetIds: string[];
}

const distinct = (ids: string[]): string[] => [...new Set(ids)];
const sceneLocations = (scene?: Scene): string[] => distinct([
  ...(scene?.locationIds || []), ...(scene?.locationId ? [scene.locationId] : []),
]);
const commonLocation = (sources: string[][]): string | undefined => {
  const first = sources[0]?.[0];
  return sources.every((ids) => ids.length === 1 && ids[0] === first) ? first : undefined;
};

const ordinarySceneImage = (asset: ReferenceAsset): boolean => isUsableStoryboardReferenceAsset(asset)
  && !['first-frame', 'last-frame', 'grid'].includes(asset.type)
  && !['first-frame', 'last-frame', 'grid'].includes(asset.role)
  && !['first-frame', 'middle-frame', 'last-frame'].includes(asset.referenceRole || '')
  && !['first-frame', 'last-frame', 'storyboard-frame', 'snapshot', 'grid'].includes(asset.imageVariant || '')
  && (asset.imageVariant === 'landscape' || !asset.sourceStoryboardId && !asset.sourceShotId)
  && !asset.sourceClipId
  && !asset.sourceVideoTaskId && !asset.sourceVideoAssetId && !asset.sourceVideoEditId;

const indexScenePictures = (project: Project) => {
  const ownerLookup = createAssetReferenceOwnerLookup(project);
  const placeByAsset = new Map<string, string>();
  const pictures = new Map<string, string[]>();
  for (const asset of project.assets) {
    if (asset.missing) continue;
    const owners = ownerLookup(asset);
    if (owners.length !== 1 || owners[0].kind !== 'location') continue;
    const place = owners[0].entity.id;
    placeByAsset.set(asset.id, place);
    if (!ordinarySceneImage(asset)) continue;
    const ids = pictures.get(place);
    if (ids) ids.push(asset.id);
    else pictures.set(place, [asset.id]);
  }
  return { placeByAsset, pictures, locations: project.locations, characters: project.characters, props: project.props,
    assetCount: project.assets.length };
};

// Batch language variants and picker edits share immutable asset/entity collections.
const pictureCatalogs = new WeakMap<Project['assets'], ReturnType<typeof indexScenePictures>>();
const scenePictures = (project: Project): ReturnType<typeof indexScenePictures> => {
  const current = pictureCatalogs.get(project.assets);
  if (current?.locations === project.locations && current.characters === project.characters
    && current.props === project.props && current.assetCount === project.assets.length) return current;
  const catalog = indexScenePictures(project);
  pictureCatalogs.set(project.assets, catalog);
  return catalog;
};

export const videoSceneReferenceLocation = (project: Project, assetId: string): string | undefined =>
  scenePictures(project).placeByAsset.get(assetId);

/** Both the picker and H3 use the adopted shot's location evidence. Broad
 * source lists may describe an entire chapter, including other rooms. */
export const buildVideoSceneReferenceGroups = (
  project: Project, board: Storyboard | undefined,
): VideoSceneReferenceGroup[] => {
  if (!board || !project.locations.length) return [];
  const locations = new Map(project.locations.map((location) => [location.id, location]));
  const plan = project.sequencePlans?.find((entry) => entry.id === board.sequencePlanId);
  const segment = plan?.segments?.find((entry) => entry.id === board.segmentId);
  const chapter = board.chapterId || plan?.chapterId;
  const chapterScenes = (project.scenes || []).filter((scene) => !scene.sourceStale && (!chapter || scene.chapterId === chapter));
  const scenesById = new Map([...chapterScenes, ...(board.sourceSceneSnapshots || [])].map((scene) => [scene.id, scene]));
  const resolveScene = (id: string): string[] => {
    const scene = scenesById.get(id);
    return scene ? sceneLocations(scene) : locations.has(id) ? [id] : [];
  };
  const fromExcerpt = (text?: string): string[] => {
    if (!text?.trim()) return [];
    const matches = chapterScenes.filter((scene) => scene.content.includes(text.trim()));
    return matches.length === 1 ? sceneLocations(matches[0]) : [];
  };
  const sourceIds = board.sourceSceneIds?.length ? board.sourceSceneIds : segment?.sourceSceneIds;
  let sourcePlaces = (sourceIds?.length ? sourceIds : [board.sceneId]).map(resolveScene);
  if (!sourcePlaces.some((ids) => ids.length) && resolveScene(board.sceneId).length) {
    sourcePlaces = [resolveScene(board.sceneId)];
  }
  if (!sourcePlaces.some((ids) => ids.length) && !segment?.contentOverridden) {
    sourcePlaces = (segment?.semanticSource?.sourceEvidence || []).map((entry) => fromExcerpt(entry.text));
  }
  const shots = board.shots || [];
  const stages = board.sceneStaging?.length ? board.sceneStaging
    : segment?.contentOverridden ? [] : segment?.semanticSource?.sceneStaging || [];
  const stageIds = distinct([...stages, ...shots.flatMap((shot) => shot.sceneStaging || [])].map((entry) => entry.sceneId));
  const stagePlaces = stageIds.map(resolveScene);
  const shared = commonLocation(stages.map((stage) => resolveScene(stage.sceneId)))
    || (stageIds.length <= 1 ? commonLocation(sourcePlaces) : undefined);

  const { placeByAsset, pictures } = scenePictures(project);
  const explicitIds = distinct([...shots.flatMap((shot) => shot.referenceAssetIds || []),
    ...(board.globalReferenceAssetIds || []), ...(board.promptPlan?.referenceAssetIds || []),
    ...(board.promptTrace?.referenceAssetIds || [])]);
  const groups = new Map<string, VideoSceneReferenceGroup>();
  const add = (id: string, confirmed: boolean, shotIndex?: number): void => {
    const location = locations.get(id);
    if (!location) return;
    let group = groups.get(id);
    if (!group) {
      const assetIds = pictures.get(id) || [];
      group = { locationId: id, name: location.name, shotIndexes: [], confirmed: false, assetIds,
        explicitAssetIds: explicitIds.filter((assetId) => assetIds.includes(assetId)) };
      groups.set(id, group);
    }
    if (confirmed) group.confirmed = true;
    if (shotIndex !== undefined && !group.shotIndexes.includes(shotIndex)) group.shotIndexes.push(shotIndex);
  };

  const inheritedCandidates = distinct([...stagePlaces.flat(), ...sourcePlaces.flat()]);
  const recordInherited = (index?: number): void => {
    if (shared) add(shared, true, index);
    else for (const id of inheritedCandidates) add(id, false);
  };
  if (!shots.length) recordInherited();
  for (const shot of shots) {
    const linked = distinct((shot.referenceAssetIds || []).flatMap((id) => placeByAsset.get(id) || []));
    const shotStages = (shot.sceneStaging || []).map((entry) => entry.sceneId);
    const localStages = shotStages.map(resolveScene);
    const stageLocation = commonLocation(localStages);
    const excerpt = fromExcerpt(shot.sourceExcerpt);
    if (linked.length) {
      for (const id of linked) add(id, linked.length === 1, linked.length === 1 ? shot.index : undefined);
    } else if (stageLocation) {
      add(stageLocation, true, shot.index);
    } else if (excerpt.length) {
      for (const id of excerpt) add(id, excerpt.length === 1, excerpt.length === 1 ? shot.index : undefined);
    } else if (localStages.some((ids) => ids.length)) {
      for (const id of distinct(localStages.flat())) add(id, false);
    } else {
      recordInherited(shot.index);
    }
  }
  for (const id of explicitIds) {
    const place = placeByAsset.get(id);
    if (place) add(place, false);
  }
  return [...groups.values()];
};
