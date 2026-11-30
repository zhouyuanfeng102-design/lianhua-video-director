import { normalizeH3PerformancePlan } from './h3PerformancePlan';
import type { H3PerformanceEvent, H3PerformancePlan, H3PerformanceVisualEvent, VideoShot } from './types';

const seconds = (value: number): string => String(Number(value.toFixed(3)));

const eventTimeInShot = (event: H3PerformanceEvent, shotStartSec: number): string => {
  const start = event.startSec === undefined ? undefined : seconds(event.startSec - shotStartSec);
  const end = event.endSec === undefined ? undefined : seconds(event.endSec - shotStartSec);
  if (start === undefined) return end === undefined ? '' : `至第${end}s，`;
  return end === undefined ? `第${start}s，` : `第${start}s–${end}s，`;
};

const inlineText = (text: string): string => text.trim().replace(/\s*\r?\n\s*/gu, ' ');

export interface H3VisualSourceAction {
  eventId: string;
  actor: string;
  movement: string;
  result?: string;
  /** Visible facial, eye, mouth, or other non-verbal reaction in this action. */
  expression?: string;
  sound?: string;
  startSec?: number;
  endSec?: number;
  speechEventId?: string;
}

export interface H3VisualSource {
  shotIndex: number;
  staging?: string;
  actions?: H3VisualSourceAction[];
  camera?: { framing?: string; position?: string; motion?: string; composition?: string };
  lighting?: string;
}

/**
 * Compose the scheduled actions with the delivery's camera and identity data.
 * The first writer owns the action, its result and its clip-relative clock.
 */
export function mergeH3VisualSources(
  performance: H3PerformancePlan,
  visualByShot: ReadonlyMap<number, H3VisualSource>,
  canonicalShots: readonly VideoShot[],
): H3PerformancePlan {
  const plan = performance.timeBase === 'clip' ? performance : normalizeH3PerformancePlan(performance);
  const deliveryByShot = new Map(plan.shots.map((shot) => [shot.shotIndex, shot]));
  return withH3ShotPresentation({
    ...plan,
    shots: canonicalShots.map((canonical) => {
      const shot = deliveryByShot.get(canonical.index) ?? {
        shotIndex: canonical.index,
        startSec: canonical.startSec,
        visualDescription: '',
        events: [],
      };
      const source = visualByShot.get(canonical.index);
      if (!source) return shot;
      const visualMetadata = new Map(shot.events.flatMap((event) => event.kind === 'visual'
        ? [[event.eventId, event.silentCharacterIds] as const] : []));
      const actions = source.actions?.map((action): H3PerformanceVisualEvent => {
        const { eventId, startSec, endSec } = action;
        const subject = action.actor?.trim() || '';
        const movement = action.movement?.trim() || '';
        const result = action.result?.trim() || '';
        const expression = action.expression?.trim() || '';
        const sound = action.sound?.trim();
        const description = [movement.startsWith(subject) ? movement : subject + movement, result, expression]
          .filter(Boolean).map((text) => /[。！？.!?]$/u.test(text) ? text : `${text}。`).join('');
        const silentCharacterIds = visualMetadata.get(eventId);
        return {
          kind: 'visual',
          eventId,
          description,
          ...(startSec === undefined ? {} : { startSec }),
          ...(endSec === undefined ? {} : { endSec }),
          ...(sound ? { soundDescription: sound } : {}),
          ...(silentCharacterIds?.length ? { silentCharacterIds } : {}),
        };
      });
      return {
        ...shot,
        startSec: canonical.startSec,
        visualDescription: source.staging?.trim() || shot.visualDescription,
        events: actions ? [...actions, ...shot.events.filter((event) => event.kind !== 'visual')] : shot.events,
      };
    }),
  }, canonicalShots);
}

/** Use the accepted ordinary shot's presentation and retain the H3 opening state. */
export function withH3ShotPresentation(
  performance: H3PerformancePlan,
  canonicalShots: readonly VideoShot[],
): H3PerformancePlan {
  const canonicalByIndex = new Map(canonicalShots.map((shot) => [shot.index, shot]));
  return {
    ...performance,
    shots: performance.shots.map((shot) => {
      const canonical = canonicalByIndex.get(shot.shotIndex);
      if (!canonical) return shot;

      const opening = shot.visualDescription.trim();
      const presentation = [canonical.camera, canonical.lighting, canonical.space]
        .map((value) => (value || '').trim())
        .filter((value) => value && value !== '无' && !opening.includes(value));
      const uniquePresentation = [...new Set(presentation)];
      if (!uniquePresentation.length) return shot;

      const sentences = uniquePresentation.map((value) => /[。！？.!?；;]$/u.test(value) ? value : `${value}。`);
      return { ...shot, visualDescription: [...sentences, opening].filter(Boolean).join('\n') };
    }),
  };
}

/**
 * Serialize the plan used to render H3. Event times in that plan are relative
 * to the clip, while the ordinary draft displays times relative to each shot.
 */
export function renderCanonicalH3VisualTimeline(
  canonicalShots: readonly VideoShot[],
  performance: H3PerformancePlan,
  visualByShot?: ReadonlyMap<number, H3VisualSource>,
): string {
  const performanceShots = new Map(performance.shots.map((shot) => [shot.shotIndex, shot]));
  return canonicalShots.map((shot) => {
    const authored = performanceShots.get(shot.index);
    const actions: string[] = [];
    const sounds: string[] = [];
    for (const event of authored?.events || []) {
      if (event.kind === 'speech') continue;
      const time = eventTimeInShot(event, shot.startSec);
      if (event.kind === 'visual' && event.description.trim()) {
        actions.push(time + inlineText(event.description));
      }
      const sound = event.kind === 'visual' ? event.soundDescription : event.vocalDescription;
      if (sound?.trim()) sounds.push(time + inlineText(sound));
    }

    const subject = shot.subject.trim().replace(/^[@＠]\s*/u, '') || '场景';
    const action = (actions.join('；') || inlineText(authored?.visualDescription || '') || '保持本镜画面')
      .replace(/\[/gu, '［').replace(/\]/gu, '］');
    const space = inlineText(shot.space || '');
    const staging = inlineText(visualByShot?.get(shot.index)?.staging || '');
    const spatialDetails = space === '无' || !space ? staging
      : !staging || space.includes(staging) ? space : `${space.replace(/[。.]$/u, '')}。${staging}`;
    return [
      `【${seconds(shot.startSec)}s-${seconds(shot.endSec)}s】主体：@${subject} 正在 [${action}]`,
      `空间：${spatialDetails || '无'}`,
      `光影：${inlineText(shot.lighting) || '无'}`,
      `镜头：${inlineText(shot.camera) || '无'}`,
      '台词：无',
      `音效：${sounds.join('；') || '无'}`,
    ].join('；');
  }).join('\n');
}
