import { useEffect, useRef, useState } from 'react';
import type { Character } from '../types';
import { poseLibraryFor, poseProseFromStory, renderPosePrompt, storyPoseConversionSource, type PoseAudience, type PoseFormat, type PoseSex, type PoseSource } from '../posePlate';
import { POSE_NSFW_RULE_ID, POSE_ORDINARY_RULE_ID } from '../posePromptRules';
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
}

export interface PoseGenerationDraft {
  prompt: string;
  taskName: string;
  ruleId: string;
  /** Story poses enter the selected rule and preset as people plus segment text. */
  convertWithRules: boolean;
}

const mentionedCharacterIds = (characters: readonly Character[], text: string, count: number): string[] => {
  const ranked = characters.map((character) => {
    const names = [character.name, ...(character.aliases || [])].map((name) => name.trim()).filter((name) => name.length >= 2);
    const index = names.reduce((best, name) => {
      const at = text.indexOf(name);
      return at >= 0 && (best < 0 || at < best) ? at : best;
    }, -1);
    return { id: character.id, index };
  }).filter((item) => item.index >= 0).sort((left, right) => left.index - right.index);
  return ranked.slice(0, count).map((item) => item.id);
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
  const openingProse = opening ? poseProseFromStory(opening.content) : '';
  const [source, setSource] = useState<PoseSource>('library');
  const [audience, setAudience] = useState<PoseAudience>('ordinary');
  const [format, setFormat] = useState<PoseFormat>('zh');
  const [count, setCount] = useState<1 | 2>(1);
  const [libraryId, setLibraryId] = useState('kneel-open');
  const [customText, setCustomText] = useState('');
  const [seenSegmentKey, setSeenSegmentKey] = useState(segmentKey);
  const [segmentId, setSegmentId] = useState(opening?.id || '');
  const [storyDraft, setStoryDraft] = useState(openingProse);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => mentionedCharacterIds(characters, openingProse, 1));
  const [sexOverrides, setSexOverrides] = useState<Record<string, PoseSex>>({});
  const storyTouchedRef = useRef(false);
  const characterTouchedRef = useRef(false);
  if (seenSegmentKey !== segmentKey) {
    const preferred = storySegments.find((segment) => segment.id === initialSegmentId) || storySegments[0];
    const prose = preferred ? poseProseFromStory(preferred.content) : '';
    setSeenSegmentKey(segmentKey);
    setSegmentId(preferred?.id || '');
    setStoryDraft(prose);
    storyTouchedRef.current = false;
    characterTouchedRef.current = false;
    setSelectedIds(mentionedCharacterIds(characters, prose, count));
  }
  const library = poseLibraryFor(audience, count);
  const activeLibraryId = library.some((entry) => entry.id === libraryId) ? libraryId : library[0]?.id || '';
  const visibleIds = selectedIds.slice(0, count);
  const activeSegment = storySegments.find((segment) => segment.id === segmentId) || storySegments[0];
  const sexes = (() => {
    if (source === 'library') return library.find((entry) => entry.id === activeLibraryId)?.sexes || [];
    const chosen = visibleIds.map((id) => {
      const override = sexOverrides[id];
      if (override) return override;
      const character = characters.find((item) => item.id === id);
      return character ? sexOf(character.gender) : '';
    }).filter((sex): sex is PoseSex => sex === 'female' || sex === 'male');
    if (chosen.length === count) return chosen;
    return count === 1 ? ['female' as const] : ['male' as const, 'female' as const];
  })();
  const storyCharacters = visibleIds.flatMap((id) => {
    const character = characters.find((item) => item.id === id);
    if (!character) return [];
    const sex: PoseSex = sexOverrides[id] || sexOf(character.gender) || 'female';
    return [{ name: character.name, sex }];
  });
  const prompt = source === 'story'
    ? storyPoseConversionSource(storyCharacters, storyDraft)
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
  const storyLabel = activeSegment ? `第${activeSegment.index}段` : '剧情姿势';
  const entry = library.find((item) => item.id === activeLibraryId);
  const taskName = `${projectName} · 姿势参考 ${source === 'library' && entry ? entry.name : source === 'story' ? storyLabel : '自定义姿势'}`;
  const onDraftChangeRef = useRef(onDraftChange);
  onDraftChangeRef.current = onDraftChange;
  useEffect(() => {
    onDraftChangeRef.current({ prompt, taskName, ruleId, convertWithRules });
  }, [prompt, taskName, ruleId, convertWithRules]);

  function applySegment(id: string, nextCount = count) {
    const segment = storySegments.find((item) => item.id === id) || storySegments[0];
    if (!segment) {
      setSegmentId('');
      setStoryDraft('');
      return;
    }
    const prose = poseProseFromStory(segment.content);
    storyTouchedRef.current = false;
    characterTouchedRef.current = false;
    setSegmentId(segment.id);
    setStoryDraft(prose);
    setSelectedIds(mentionedCharacterIds(characters, prose, nextCount));
  }

  function setPoseCount(next: 1 | 2) {
    setCount(next);
    if (source !== 'story' || characterTouchedRef.current) return;
    const prose = storyDraft || (activeSegment ? poseProseFromStory(activeSegment.content) : '');
    setSelectedIds(mentionedCharacterIds(characters, prose, next));
  }

  function toggleCharacter(id: string) {
    characterTouchedRef.current = true;
    setSelectedIds((current) => {
      const visible = current.slice(0, count);
      if (visible.includes(id)) return visible.filter((item) => item !== id);
      return [...visible, id].slice(-count);
    });
  }

  return <div className="pose-workbench">
    <div className="pose-toolbar">
      <div className="segmented" role="group" aria-label="姿势来源">
        <button type="button" className={`segment ${source === 'story' ? 'active' : ''}`} onClick={() => { setSource('story'); if (!storyTouchedRef.current) applySegment(segmentId || activeSegment?.id || ''); }}>剧情姿势</button>
        <button type="button" className={`segment ${source === 'library' ? 'active' : ''}`} onClick={() => setSource('library')}>姿势库</button>
        <button type="button" className={`segment ${source === 'custom' ? 'active' : ''}`} onClick={() => setSource('custom')}>自定义姿势</button>
      </div>
      <div className="segmented" role="group" aria-label="姿势尺度">
        <button type="button" className={`segment ${audience === 'ordinary' ? 'active' : ''}`} onClick={() => { setAudience('ordinary'); setPoseCount(1); }}>普通姿势</button>
        <button type="button" className={`segment ${audience === 'nsfw' ? 'active' : ''}`} onClick={() => { setAudience('nsfw'); setPoseCount(2); }}>NSFW姿势</button>
      </div>
      <div className="segmented" role="group" aria-label="姿势人数">
        <button type="button" className={`segment ${count === 1 ? 'active' : ''}`} onClick={() => setPoseCount(1)}>单人</button>
        <button type="button" className={`segment ${count === 2 ? 'active' : ''}`} onClick={() => setPoseCount(2)}>双人</button>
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
            <input type="checkbox" checked={visibleIds.includes(character.id)} onChange={() => toggleCharacter(character.id)} />
            <span className="pose-character-name">{character.name}</span>
            <select aria-label={`${character.name}的人模体态`} value={sexOverrides[character.id] || sexOf(character.gender) || 'female'} onChange={(event) => setSexOverrides((current) => ({ ...current, [character.id]: event.target.value as PoseSex }))}>
              <option value="female">女性人模</option>
              <option value="male">男性人模</option>
            </select>
          </label>)}
          {characters.length === 0 && <p className="muted">{source === 'story' ? '项目里还没有人物。生成时只把这一段姿势交给规则和预设。' : '项目里还没有人物。成稿先用默认人模体态。'}</p>}
        </div>
      </div>}
      {source === 'story' && <>
        <label className="field"><span>选择剧情段</span>
          {storySegments.length > 0 ? <select aria-label="选择剧情段" value={activeSegment?.id || ''} onChange={(event) => applySegment(event.target.value)}>
            {storySegments.map((segment) => <option key={segment.id} value={segment.id}>{`第 ${segment.index} 段${segment.title.trim() ? ` · ${segment.title.trim()}` : ''}`}</option>)}
          </select> : <p className="muted">当前章节还没有拆好的剧情段。下面可以直接写这一拍的姿势。</p>}
        </label>
        <label className="field"><span>这一段里要画的姿势</span>
          <textarea aria-label="剧情姿势" rows={5} value={storyDraft} onChange={(event) => { storyTouchedRef.current = true; setStoryDraft(event.target.value); }} placeholder="选一段后会填入该段正文。可以删到只留这一拍的姿势。" />
        </label>
      </>}
      {source === 'custom' && <label className="field"><span>自定义姿势</span>
        <textarea aria-label="自定义姿势" rows={5} value={customText} onChange={(event) => setCustomText(event.target.value)} placeholder="写清谁跪着、谁的手在哪、哪一处着地。" />
      </label>}
      {source === 'story' ? <div className="pose-prompt-preview">
        <p>生成时调用文字 API，按右侧生图规则集和分类预设，把所选人物和这一段姿势转成提示词，再交给生图模型。</p>
        <details>
          <summary>查看交给文字 API 的内容</summary>
          <pre>{prompt || '选好剧情段后，这里显示交给规则的人物和姿势。'}</pre>
        </details>
      </div> : <details className="pose-prompt-preview">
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
