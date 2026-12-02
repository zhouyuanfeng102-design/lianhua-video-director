/** Visible people with a speaking or acting role in this segment's staging.
 * Their labels are local to the prompt and never become project identities. */
export interface H3SceneCastMember {
  name: string;
  appearance: string;
  shots: { shotIndex: number; position: string; entryEventId?: string }[];
}

export const H3_SCENE_CAST_RULE = [
  '以本段原文和已采纳的逐镜执行稿为依据，为每个可独立辨认的临时出镜人物交付一条 sceneCast 记录，包括无名字的职务人物。同一人跨镜使用同一个稳定称呼。画外、仅被提及的人物保持原参与方式，成群背景人物按原群体及数量描述，已建档人物使用各自原有身份。',
  'sceneCast 是外层 JSON 人物数组。每条形如 {"name":"门左侍者","appearance":"二十多岁，肤色偏暖，窄脸，黑发束高髻，身形清瘦，穿深蓝色短袍","shots":[{"shotIndex":1,"position":"立在门左，朝向门外"}]}。对实际出镜的每一人分别写清基本外貌，采用取景可见的年龄感、脸部、发型、肤色、身形及衣着。原文及已确认画面有外貌就沿用，缺少时按当段时代、场地与职务拟定特征，使各人的长相可辨并区别于已建档人物。姿势、表情、站位和职业放在各自原有字段，按原文逐镜填写出镜位置。',
  '已有输入 sceneCast 时，按该表沿用称呼、外貌和出镜镜次；只有局部画外或被遮挡时照实际可见状态描述。staging、镜头切入和各自的动作继续使用原有称呼与站位，actions.actor 使用相同称呼。程序负责排版各人的外貌与 Subject 编号，临时人物无需另写手工 Subject 条目、characterId 或参考图片编号。有限更新沿用已确认的人数、身份、外貌及各自站位，按本次任务权限修改。无此类人物时 sceneCast 为空数组。',
  '切入时已入画者的 position 写这一刻的站位。中途才入画者在 shots 条目填写 entryEventId，对应 actions 中实际入画的 eventId，position 只写首次出现的部位及所在方位，随后站定的位置写在实际站定的动作里。',
].join('\n');

/** Like other optional delivery fields, these records can be absent in old responses. */
export function readH3SceneCast(value: unknown): H3SceneCastMember[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): H3SceneCastMember[] => {
    if (typeof item?.name !== 'string' || typeof item.appearance !== 'string' || !Array.isArray(item.shots)) return [];
    const name = item.name.trim();
    const appearance = item.appearance.trim().replace(/[。.!！?？]+$/u, '');
    const shots = item.shots.flatMap((shot: unknown) => {
      const entry = shot as { shotIndex?: unknown; position?: unknown; entryEventId?: unknown } | null;
      return Number.isInteger(entry?.shotIndex) && typeof entry?.position === 'string'
        ? [{ shotIndex: entry.shotIndex as number, position: entry.position.trim().replace(/[。.!！?？]+$/u, ''),
          ...(typeof entry.entryEventId === 'string' && entry.entryEventId.trim() ? { entryEventId: entry.entryEventId.trim() } : {}) }]
        : [];
    });
    return name && appearance && shots.length ? [{ name, appearance, shots }] : [];
  });
}

export function h3SceneCastPresentation(
  cast: readonly H3SceneCastMember[],
  shotIndexes: ReadonlySet<number>,
  fullReference: boolean,
  reservedText: string,
) {
  const usedNumbers = new Set(Array.from(reservedText.matchAll(/<Subject\s+(\d+)>/gu), (match) => Number(match[1])));
  const definitions: string[] = [];
  const appearanceByShot = new Map<number, string[]>();
  const appearanceByEvent = new Map<number, Map<string, string[]>>();
  for (const { name, appearance, shots } of cast) {
    const shown = shots.filter(({ shotIndex }) => shotIndexes.has(shotIndex));
    if (!shown.length) continue;
    let label = name;
    if (fullReference) {
      let number = 1;
      while (usedNumbers.has(number)) number += 1;
      usedNumbers.add(number);
      label = `<Subject ${number}> ${name}`;
      definitions.push(`${label}，${appearance}。`);
    }
    const firstShot = Math.min(...shown.map(({ shotIndex }) => shotIndex));
    for (const { shotIndex, position, entryEventId } of shown) {
      const details = [label, !fullReference && shotIndex === firstShot ? appearance : '', position].filter(Boolean);
      const text = `${details.join('，')}。`;
      if (entryEventId) {
        const events = appearanceByEvent.get(shotIndex) || new Map<string, string[]>();
        events.set(entryEventId, [...(events.get(entryEventId) || []), text]);
        appearanceByEvent.set(shotIndex, events);
      } else {
        appearanceByShot.set(shotIndex, [...(appearanceByShot.get(shotIndex) || []), text]);
      }
    }
  }
  return { definitions, appearanceByShot, appearanceByEvent };
}
