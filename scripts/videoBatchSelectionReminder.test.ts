import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import ts from 'typescript';
import { createInitialState } from '../src/storage';
import { emptyVideoDraft, type VideoDirectorBatchDraft } from '../src/videoDirectorDraft';
import type { Project, Storyboard, VideoSequencePlan } from '../src/types';

type Props = Record<string, any>;
type Element = React.ReactElement<Props>;
interface Slot { value?: any; deps?: readonly unknown[]; cleanup?: () => void }
const sameDeps = (left?: readonly unknown[], right?: readonly unknown[]) => Boolean(left && right && left.length === right.length && left.every((value, index) => Object.is(value, right[index])));
const nodesOf = (value: React.ReactNode): Element[] => Array.isArray(value) ? value.flatMap(nodesOf)
  : React.isValidElement<Props>(value) ? [value, ...nodesOf(value.props.children)] : [];
const textOf = (value: React.ReactNode): string => value == null || typeof value === 'boolean' ? ''
  : Array.isArray(value) ? value.map(textOf).join('') : React.isValidElement<Props>(value) ? textOf(value.props.children) : String(value);

const state = createInitialState();
const project = { ...state.project, id: 'selection-reminder-project', assets: [], generationTasks: [] } as Project;
const settings = { ...state.settings, videoBackend: 'api' as const, videoSource: 'api' as const, activeVideoApiProfileId: null, videoApiProfiles: [],
  videoTaskApi: { ...state.settings.videoTaskApi, enabled: true, provider: 'generic' as const, model: 'local-test', apiKey: '', endpoint: 'https://local-test.invalid/generate', requestTemplate: '' } };
const boards = [1, 2].map((index): Storyboard => ({
  id: `reminder-board-${index}`, sceneId: project.scenes[0].id, sourceStoryTitle: '两段剧情', workflow: 'drama', inputMode: 'text_reference',
  durationSec: 10, durationPreset: '15s', shotMode: 'auto', pace: 'standard', aspectRatio: '16:9', resolution: '720p', audioMode: 'stereo',
  stylePresetId: '', ruleSetId: '', converterPresetId: '', globalLock: '', globalReferenceAssetIds: [], shots: [], finalPrompt: `第${index}段保留原文`,
  sequencePlanId: 'reminder', segmentId: `reminder-segment-${index}`, segmentIndex: index, segmentCount: 2, createdAt: 1, updatedAt: index,
}));
const plan: VideoSequencePlan = { id: 'reminder', title: '两段剧情', sourceStoryTitle: '两段剧情', sourceStoryContent: '原始全文', durationMode: 'ai-estimated',
  totalDurationSec: 20, segmentDurationSec: 10, segmentationMode: 'natural', fitStatus: 'balanced', planningStage: 'segmented', createdAt: 1, updatedAt: 1,
  segments: boards.map((board, index) => ({ id: board.segmentId!, index: index + 1, title: `片段${index + 1}`, globalStartSec: index * 10,
    globalEndSec: (index + 1) * 10, durationSec: 10, content: `原文${index + 1}`, summary: '', sourceSceneIds: [board.sceneId], sourceBeatIds: [],
    narrativePurpose: '', entryState: '', exitState: '', transitionHint: '', storyboardId: board.id, status: 'ready' })) };
project.storyboards = boards;
project.sequencePlans = [plan];
const savedBatch: VideoDirectorBatchDraft = {
  planId: plan.id, backend: 'api', workflowId: '', apiProfileId: '', parameterText: '{}', parameterDrafts: [],
  selectedKeys: [`${boards[0].id}:ordinary:zh`, 'gone-board:ordinary:zh'],
  languages: { [boards[0].segmentId!]: 'zh' }, promptFormat: 'ordinary',
  referenceOverrides: {}, referenceRoleOverrides: {}, automaticTails: {}, tailCharacterModes: {},
  previewSegmentId: '', previewPane: 'prompt', settingsCollapsed: false, query: '',
};

let cursor = 0;
let dirty = true;
let pending: Array<() => void> = [];
const slots: Slot[] = [];
const hooks = {
  useCallback(callback: unknown) { return callback; },
  useState(initialValue: unknown) {
    const index = cursor++;
    if (!slots[index]) slots[index] = { value: typeof initialValue === 'function' ? (initialValue as () => unknown)() : initialValue };
    const slot = slots[index];
    return [slot.value, (next: any) => { const value = typeof next === 'function' ? next(slot.value) : next; if (!Object.is(slot.value, value)) { slot.value = value; dirty = true; } }];
  },
  useRef(value: unknown) { const index = cursor++; if (!slots[index]) slots[index] = { value: { current: value } }; return slots[index].value; },
  useMemo(run: () => unknown, deps?: readonly unknown[]) { const index = cursor++; if (!slots[index] || !sameDeps(slots[index].deps, deps)) slots[index] = { value: run(), deps }; return slots[index].value; },
  useEffect(run: () => (() => void) | void, deps?: readonly unknown[]) {
    const index = cursor++;
    if (!slots[index] || !sameDeps(slots[index].deps, deps)) {
      const previous = slots[index]; slots[index] = { ...previous, deps };
      pending.push(() => { previous?.cleanup?.(); slots[index].cleanup = run() || undefined; });
    }
  },
};
const productionRequire = createRequire(new URL('../src/components/VideoDirectorView.tsx', import.meta.url));
const components = new Map<string, (props: Props) => null>();
const componentExports = new Proxy({}, { get(_target, name) {
  if (name === '__esModule') return true;
  const key = String(name);
  if (!components.has(key)) components.set(key, Object.defineProperty(() => null, 'name', { value: key }));
  return components.get(key);
} });
const module = { exports: {} as Record<string, any> };
const compiled = ts.transpileModule(readFileSync(new URL('../src/components/VideoDirectorView.tsx', import.meta.url), 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React },
}).outputText;
new Function('require', 'module', 'exports', 'React', `${compiled}\nmodule.exports.Batch = VideoBatchPanel;`)((name: string) => {
  if (name === 'react') return { ...React, ...hooks };
  if (name.endsWith('.css')) return {};
  if (name.startsWith('./')) return componentExports;
  return productionRequire(name);
}, module, module.exports, React);

let tree: React.ReactNode;
let submissions = 0;
const render = () => {
  let attempts = 0;
  do {
    assert.ok(attempts++ < 20, 'batch hooks settle'); cursor = 0; dirty = false;
    tree = module.exports.Batch({
      project, settings, savedBatch, controller: { startBatch: async () => { submissions += 1; throw new Error('reminder test must never submit video'); } },
      initialDraft: { ...emptyVideoDraft(settings), source: { promptFormat: 'ordinary' } }, initialParameterText: '{}',
      onSubmittingChange: () => {}, onBatchDraftChange: () => {},
    });
    const effects = pending; pending = []; effects.forEach((effect) => effect());
  } while (dirty);
};
render();
const text = textOf(tree);
const button = nodesOf(tree).find((node) => node.type === 'button' && textOf(node.props.children) === '检查并生成 1 段视频');
assert.ok(button, 'the resolvable segment stays available to generate');
assert.equal(button.props.disabled, false);
assert.match(text, /有 1 段已选记录当前没有可提交稿件，生成时会跳过；其余已选稿件可以继续生成。/u);
assert.doesNotMatch(text, /部分已选稿件已变化或不存在/u);
button.props.onClick();
render();
assert.match(textOf(tree), /确认生成 1 段/u);
assert.equal(submissions, 0);
console.log('Video batch selection reminder check passed: stale selection is noted and does not block the remaining segment.');
