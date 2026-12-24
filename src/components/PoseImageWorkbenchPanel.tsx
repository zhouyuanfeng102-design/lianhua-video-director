import { useEffect, useRef, useState } from 'react';
import type { Character } from '../types';
import { poseLibraryFor, posePlotForStory, renderPosePrompt, storyPoseConversionSource, type PoseAudience, type PoseFormat, type PoseSex, type PoseSource } from '../posePlate';
import { POSE_NSFW_RULE_ID, POSE_ORDINARY_RULE_ID, POSE_PRESET_IDS } from '../posePromptRules';
import '../poseWorkbench.css';

const sexOf = (gender: string): PoseSex | '' => {
  const value = gender.trim();
  if (/女|female|woman/iu.test(value) && !/男/u.test(value)) return 'female';
  if (/男|male|man/iu.test(value) && !/女/u.test(value)) return 'male';
  return '';
};

export interface PoseStorySegment {
  id: string;
  index: number;
  title: string;
  content: string;
  /** Saved Chinese prompt for this segment. Empty when that prompt is not current. */
  promptText?: string;
  /** Names already tied to this segment, used only to check people. */
  participantNames?: readonly string[];
}

export interface PoseGenerationDraft {
  prompt: string;
  taskName: string;
  ruleId: string;
  /** Story and custom poses follow the checked people. Library leaves the preset alone. */
  presetId?: string;
  /** Story poses enter the selected rule and preset as people plus segment text. */
  convertWithRules: boolean;
}

const plotOf = (segment?: PoseStorySegment): string => (
  segment ? posePlotForStory(segment.promptText || '') : ''
);

const mentionedCharacterIds = (characters: readonly Character[], text: string, participantNames: readonly string[] = []): string[] => {
  const ranked = characters.map((character) => {
    const names = [character.name, ...(character.aliases || [])].map((name) => name.trim()).filter((name) => name.length >= 2);
    const index = names.reduce((best, name) => {
      const at = text.indexOf(name);
      return at >= 0 && (best < 0 || at < best) ? at : best;
    }, -1);
    return { id: character.id, index };
  }).filter((item) => item.index >= 0).sort((left, right) => left.index - right.index);
  const ids = ranked.map((item) => item.id);
  const named = new Set(participantNames.map((name) => name.trim()).filter((name) => name.length >= 2));
  if (!named.size) return ids;
  const extras = characters.filter((character) => {
    const names = [character.name, ...(character.aliases || [])].map((name) => name.trim());
    return names.some((name) => named.has(name));
  }).map((character) => character.id);
  return [...new Set([...ids, ...extras])];
};

interface Props {
  projectName: string;
  characters: readonly Character[];
  storySegments: readonly PoseStorySegment[];
  initialSegmentId?: string;
  onDraftChange: (draft: PoseGenerationDraft) => void;
  onManageRules: () => void;
}

export function PoseImageWorkbenchPanel({ projectName, characters, storySegments, initialSegmentId = '', onDraftChange, onManageRules }: Props) {
  const segmentKey = storySegments.map((segment) => segment.id).join('|');
  const opening = storySegments.find((segment) => segment.id === initialSegmentId) || storySegments[0];
  const openingProse = plotOf(opening);
  const [source, setSource] = useState<PoseSource>('library');
  const [audience, setAudience] = useState<PoseAudience>('ordinary');
  const [format, setFormat] = useState<PoseFormat>('zh');
  const [count, setCount] = useState<1 | 2>(1);
  const [libraryId, setLibraryId] = useState('kneel-open');
  const [customText, setCustomText] = useState('');
  const [seenSegmentKey, setSeenSegmentKey] = useState(segmentKey);
  const [segmentId, setSegmentId] = useState(opening?.id || '');
  const [selectedIds, setSelectedIds] = useState<string[]>(() => mentionedCharacterIds(characters, openingProse, opening?.participantNames || []));
  const [sexOverrides, setSexOverrides] = useState<Record<string, PoseSex>>({});
  if (seenSegmentKey !== segmentKey) {
    const preferred = storySegments.find((segment) => segment.id === initialSegmentId) || storySegments[0];
    const prose = plotOf(preferred);
    setSeenSegmentKey(segmentKey);
    setSegmentId(preferred?.id || '');
    setSelectedIds(mentionedCharacterIds(characters, prose, preferred?.participantNames || []));
  }
  const library = poseLibraryFor(audience, count);
  const activeLibraryId = library.some((entry) => entry.id === libraryId) ? libraryId : library[0]?.id || '';
  const activeSegment = storySegments.find((segment) => segment.id === segmentId) || storySegments[0];
  const pickedPeople = selectedIds.flatMap((id) => {
    const character = characters.find((item) => item.id === id);
    if (!character) return [];
    const sex: PoseSex = sexOverrides[id] || sexOf(character.gender) || 'female';
    return [{ id, name: character.name, sex }];
  });
  const sexes = source === 'library'
    ? (library.find((entry) => entry.id === activeLibraryId)?.sexes || [])
    : pickedPeople.length > 0
      ? pickedPeople.map((person) => person.sex)
      : source === 'custom' && characters.length === 0
        ? ['female' as const]
        : [];
  const storyPlot = plotOf(activeSegment);
  const prompt = source === 'story'
    ? storyPoseConversionSource(pickedPeople, storyPlot)
    : renderPosePrompt({
      audience,
      format,
      source,
      libraryId: activeLibraryId,
      poseText: customText,
      sexes,
    });
  const convertWithRules = source === 'story';
  const ruleId = audience === 'nsfw' ? POSE_NSFW_RULE_ID : POSE_ORDINARY_RULE_ID;
  const presetId = source === 'story'
    ? (pickedPeople.length >= 2 ? POSE_PRESET_IDS.storyPair : POSE_PRESET_IDS.storySolo)
    : source === 'custom'
      ? (pickedPeople.length >= 2 ? POSE_PRESET_IDS.customPair : POSE_PRESET_IDS.customSolo)
      : undefined;
  const storyLabel = activeSegment ? `第${activeSegment.index}段` : '剧情姿势';
  const entry = library.find((item) => item.id === activeLibraryId);
  const taskName = `${projectName} · 姿势参考 ${source === 'library' && entry ? entry.name : source === 'story' ? storyLabel : '自定义姿势'}`;
  const onDraftChangeRef = useRef(onDraftChange);
  onDraftChangeRef.current = onDraftChange;
  useEffect(() => {
    onDraftChangeRef.current({ prompt, taskName, ruleId, convertWithRules, presetId });
  }, [prompt, taskName, ruleId, convertWithRules, presetId]);

  function applySegment(id: string) {
    const segment = storySegments.find((item) => item.id === id) || storySegments[0];
    if (!segment) {
      setSegmentId('');
      return;
    }
    const prose = plotOf(segment);
    setSegmentId(segment.id);
    setSelectedIds(mentionedCharacterIds(characters, prose, segment.participantNames || []));
  }

  function setLibraryCount(next: 1 | 2) {
    setCount(next);
  }

  function toggleCharacter(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  return <div className="pose-workbench">
    <div className="pose-toolbar">
      <div className="pose-source-stack">
        <div className="segmented" role="group" aria-label="姿势来源">
          <button type="button" className={`segment ${source === 'story' ? 'active' : ''}`} onClick={() => { setSource('story'); applySegment(segmentId || activeSegment?.id || ''); }}>剧情姿势</button>
          <button type="button" className={`segment ${source === 'library' ? 'active' : ''}`} onClick={() => setSource('library')}>姿势库</button>
          <button type="button" className={`segment ${source === 'custom' ? 'active' : ''}`} onClick={() => setSource('custom')}>自定义姿势</button>
        </div>
        <div className="pose-source-child">
          <span>尺度</span>
          <div className="segmented" role="group" aria-label="姿势尺度">
            <button type="button" className={`segment ${audience === 'ordinary' ? 'active' : ''}`} onClick={() => { setAudience('ordinary'); if (source === 'library') setLibraryCount(1); }}>普通姿势</button>
            <button type="button" className={`segment ${audience === 'nsfw' ? 'active' : ''}`} onClick={() => { setAudience('nsfw'); if (source === 'library') setLibraryCount(2); }}>NSFW姿势</button>
          </div>
          {source === 'library' && <div className="segmented" role="group" aria-label="姿势人数">
            <button type="button" className={`segment ${count === 1 ? 'active' : ''}`} onClick={() => setLibraryCount(1)}>单人</button>
            <button type="button" className={`segment ${count === 2 ? 'active' : ''}`} onClick={() => setLibraryCount(2)}>双人</button>
          </div>}
        </div>
      </div>
      {source !== 'story' && <label className="pose-format"><span>成稿</span>
        <select aria-label="姿势成稿格式" value={format} onChange={(event) => setFormat(event.target.value as PoseFormat)}>
          <option value="zh">中文自然语言</option>
          <option value="en">English</option>
          <option value="sd-tags">SD / ComfyUI 标签</option>
          <option value="nai-tags">NovelAI 标签</option>
        </select>
      </label>}
    </div>
    <div className="pose-workbench-body">
      {source === 'library' && <label className="field"><span>姿势</span>
        <select aria-label="姿势库" value={activeLibraryId} onChange={(event) => setLibraryId(event.target.value)}>
          {library.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select>
      </label>}
      {source !== 'library' && <div className="field">
        <span>对应人物</span>
        <div className="pose-character-list">
          {characters.map((character) => <label key={character.id}>
            <input type="checkbox" checked={pickedPeople.some((person) => person.id === character.id)} onChange={() => toggleCharacter(character.id)} />
            <span className="pose-character-name">{character.name}</span>
            <select aria-label={`${character.name}的人模体态`} value={sexOverrides[character.id] || sexOf(character.gender) || 'female'} onChange={(event) => setSexOverrides((current) => ({ ...current, [character.id]: event.target.value as PoseSex }))}>
              <option value="female">女性人模</option>
              <option value="male">男性人模</option>
            </select>
          </label>)}
          {characters.length === 0 && <p className="muted">{source === 'story' ? '项目里还没有人物。生成时只把这一段原文交给规则转化器。' : '项目里还没有人物。成稿先用默认人模体态。'}</p>}
        </div>
      </div>}
      {source === 'story' && <>
        <label className="field"><span>选择剧情段</span>
          {storySegments.length > 0 ? <select aria-label="选择剧情段" value={activeSegment?.id || ''} onChange={(event) => applySegment(event.target.value)}>
            {storySegments.map((segment) => <option key={segment.id} value={segment.id}>{`第 ${segment.index} 段${segment.title.trim() ? ` · ${segment.title.trim()}` : ''}`}</option>)}
          </select> : <p className="muted">当前章节还没有拆好的剧情段。要自己写姿势，用自定义姿势。</p>}
        </label>
        <p>{storyPlot ? '生成时把这一段已保存的提示词原文交给规则转化器，按右侧生图规则集和分类预设写成姿势提示词。页面上不展开提示词。' : '这一段还没有已保存的提示词原文。'}</p>
      </>}
      {source === 'custom' && <label className="field"><span>自定义姿势</span>
        <textarea aria-label="自定义姿势" rows={5} value={customText} onChange={(event) => setCustomText(event.target.value)} placeholder="写清谁跪着、谁的手在哪、哪一处着地。" />
      </label>}
      {source === 'story' ? null : <details className="pose-prompt-preview">
        <summary>将发给生图的成稿</summary>
        <pre>{prompt || '选好姿势后，这里显示实际发给生图的文字。'}</pre>
      </details>}
    </div>
    <div className="pose-workbench-actions">
      <p>成品是纯黑背景上的浅灰无脸人模。分辨率、数量和生成在右侧。</p>
      <button type="button" className="btn small" onClick={onManageRules}>查看姿势规则</button>
    </div>
  </div>;
}
