import { applyH3CombatPlacement, selectH3Combat } from './h3CombatCatalog';
import { applyH3PosePlacement, selectH3Pose } from './h3PoseCatalog';
import { H3_REAR_ENTRY_ALIGN_EN, H3_REAR_ENTRY_ALIGN_ZH } from './h3RearEntryPose';

/** Face-to-face supine contact: knee flexion, pelvic axis, and camera.
 * The sentences are positive. Hailuo and other video models bend a free knee
 * either way, and an on-axis pelvis close-up flips the pelvic axis.
 */

export const SUPINE_KNEE_BODY_SENTENCE = '两条大腿从她自己的髋向外打开，膝头留在他身体的左右外侧。膝只朝她自己的臀弯。小腿从这侧膝头折回她自己的臀，脚后跟留在床面上，贴着她自己的臀这一侧。膝盖正面朝向天花板。';

/** Ankles stay in his hands and move apart. The shin follows that hand.
 * The bed-fold sentence is a different pose: heels rest on the surface.
 * Hailuo bends the knee backward when both chains are written, or when the
 * legs are also placed in the foreground toward the lens.
 */
export const ANKLE_SPREAD_KNEE_SENTENCE = '他的双手握住她的左右脚踝，向两侧分开。两条大腿从她自己的髋向两侧打开。膝头留在她的髋和这只脚踝之间。膝盖正面朝向天花板，膝窝朝向这一拍的案面。小腿从这侧膝头连到他手里的这只脚踝。这只脚踝留在他的手里，留在案面两侧、案面这一高度。摄影机留在案面侧面，看见她的侧脸和膝头。';

export const ANKLE_SPREAD_KNEE_SENTENCE_EN = 'His hands hold her left and right ankles and part them to either side. Each thigh opens outward from her own hip. Each knee stays between her hip and that ankle. The front of the knee stays toward the ceiling, and the back of the knee stays toward the desk. The shin runs from that knee to the ankle in his hand. That ankle remains in his hand, out to either side of the desk, at the height of the desk. The camera stays beside the desk and sees the side of her face and the front of her knee.';

const ANKLE_HELD = /握(?:住)?(?:她的)?(?:左右)?脚踝|握踝|grips? [^.]{0,60}ankles|gripping [^.]{0,60}ankles/iu;

/** Feet are in his hands. This is not the heels-on-the-surface fold. */
export const isAnkleHeldSpread = (text: string): boolean => ANKLE_HELD.test(String(text || ''));

export const SUPINE_PELVIS_BODY_SENTENCE = '他跪在她两腿之间的床面上。他的髋留在她两腿之间的空处，面对她。她的两条大腿分开，分在他的髋左右。他的双膝留在床面上，一膝在她左大腿内侧，一膝在她右大腿内侧，重量留在他自己的双膝上。他的髋留在她骨盆这一高度。他的腹股沟对着她骨盆前面的穴口，并留在这个穴口的同一高度。他的小腹留在床面上方，和她的小腹分开。他的胸口对着她的胸口。肉棒只连在这名男性自己的腹股沟上。对准时龟头对着她骨盆前面的穴口。进入后肉棒从他的腹股沟水平连到这个穴口，茎身留在这个穴口的高度，根留在他的腹股沟。阴唇留在她自己的骨盆前面。';

export const SUPINE_CAMERA_BODY_SENTENCE = '胸口朝上、脸朝上只说明她仰躺。他在她两腿之间且胸口对着她时，动作里写他看着她，他的眼睛留在她的眼睛上，她的眼睛留在他的眼睛上。两腿之间只写他的髋。摄影机从两人脸的连线横看过去，两张脸都留在画面里。他的人留在她两腿之间。他的胸口对着她的胸口，他的脸对着她的脸。原文写挺立或直直挺立时，肉棒只连在这名男性自己的腹股沟上，龟头对着她骨盆前面的穴口。不写成沿着胸口，也不写成从她的骨盆长出。直直挺立不译成 stands straight up。覆压、压上来写成他跪在她两腿之间的床面上，双膝留在床面上，一膝在她左大腿内侧，一膝在她右大腿内侧，重量留在他自己的双膝上，髋留在她骨盆这一高度，脸对着她的脸，胸口对着她的胸口。不译成 presses down，也不译成 covering her，也不译成 presses over，也不译成 beside her，也不译成 From behind。';

const SUPINE_ORAL_WRITER_CLAUSE = '原文是舔、舌尖或分开阴唇，且没有写进入、抽送、抽插、没入时，他的脸留在她骨盆前面，人留在她两腿之间，双膝留在床面上、留在她膝头靠近她脚的那一侧，小腹离开她的小腹。原文写了进入、抽送、抽插或没入时，才写腹股沟对着穴口。';

const ANKLE_SPREAD_WRITER_CLAUSE = `原文这一拍握住她的脚踝向两侧分开时，写这一句：${ANKLE_SPREAD_KNEE_SENTENCE}脚留在支撑面上、没有被手握住时，才写：`;

export const SUPINE_ORIENTATION_WRITER_RULE = `${ANKLE_SPREAD_WRITER_CLAUSE}${SUPINE_KNEE_BODY_SENTENCE}${SUPINE_ORAL_WRITER_CLAUSE}${SUPINE_PELVIS_BODY_SENTENCE}${SUPINE_CAMERA_BODY_SENTENCE}不把肉棒写成直直挺立，不把摄影机写到与相接处齐平，也不把相接的骨盆铺满画面。不再写脚朝她的脸、朝镜头或在空中摇晃。`;

export const SUPINE_KNEE_BODY_SENTENCE_EN = 'Each thigh opens outward from her own hip, and each knee remains outside his torso. The knee bends only back toward her own buttock. The shin folds from that knee back to that buttock, and the heel remains on the bed against it. The front of the knee remains toward the ceiling.';

export const SUPINE_ORAL_PELVIS_SENTENCE = '他的脸留在她骨盆前面，人留在她两腿之间。他的双膝留在床面上，留在她膝头靠近她脚的那一侧，重量留在他自己的双膝上。他的小腹离开她的小腹。';

export const SUPINE_ORAL_PELVIS_SENTENCE_EN = 'His face remains at the front of her pelvis. He remains between her thighs. His knees remain on the bed, on the side of her knees nearer her feet. His weight remains on his own knees. His abdomen remains off her abdomen.';

export const SUPINE_BETWEEN_THIGHS_EN = 'He kneels on the bed in the space between her thighs. His hips remain between her thighs at the height of her pelvis, facing her. Her thighs spread apart on either side of his hips. His knees remain on the bed, one knee on the inner side of her left thigh and one knee on the inner side of her right thigh. His weight remains on his own knees.';

export const SUPINE_PELVIS_BODY_SENTENCE_EN = `${SUPINE_BETWEEN_THIGHS_EN} His groin remains toward the vaginal opening on the front of her pelvis, at the same height as that opening. His abdomen remains off her abdomen. His chest remains toward her chest. His penis remains attached only at his own groin. Before entry the glans remains aimed at that opening. After entry the shaft runs level from his groin to that opening at the height of her pelvis and the base remains at his groin. Her labia remain on the front of her own pelvis.`;

export const SUPINE_CAMERA_BODY_SENTENCE_EN = 'Chest toward the ceiling and face upward only mean she is lying on her back. While his hips are between her thighs and his chest is toward her chest, the action says he looks at her: his eyes remain on her eyes and her eyes remain on his eyes. Between her thighs is where his hips are. The camera looks across the line between their faces and keeps both faces in the frame. His body remains between her thighs. His chest remains toward her chest and his face remains toward her face. An erection in this beat remains attached at his groin, and the glans remains aimed at the vaginal opening on the front of her pelvis.';

const SUPINE_ORAL_WRITER_CLAUSE_EN = 'When the source is licking, a tongue, or parting her labia, and it does not write entry or thrusting, his face remains at the front of her pelvis, he remains between her thighs, and his knees remain on the bed on the side of her knees nearer her feet. When the source writes entry or thrusting, his groin remains toward the vaginal opening.';

const ANKLE_SPREAD_WRITER_CLAUSE_EN = `When this beat holds her ankles and parts them, write this: ${ANKLE_SPREAD_KNEE_SENTENCE_EN} When the feet stay on the surface and are not held, write this instead: `;

export const SUPINE_ORIENTATION_WRITER_RULE_EN = `${ANKLE_SPREAD_WRITER_CLAUSE_EN}${SUPINE_KNEE_BODY_SENTENCE_EN} ${SUPINE_ORAL_WRITER_CLAUSE_EN} ${SUPINE_PELVIS_BODY_SENTENCE_EN} ${SUPINE_CAMERA_BODY_SENTENCE_EN}`;

const PENIS_AXIS = '留在这名男性自己的腹股沟上，龟头对着她骨盆前面的穴口';

const LEGACY_PRESS_DOWN_CN = '他覆压而下，他的髋留在她两腿之间的空处，他的腹股沟对着她骨盆前面的穴口，他的胸口对着她的胸口。';
const LEGACY_PRESS_DOWN_EN = 'He presses down with his hips in the space between her thighs, his groin toward the vaginal opening on the front of her pelvis, and his chest toward her chest. His penis remains attached only at his own groin. Before entry the glans remains aimed at that opening. After entry the shaft runs from his groin to that opening and the base remains at his groin. Her labia remain on the front of her own pelvis.';
const LEGACY_PRESS_DOWN_EN_OPEN = 'He presses down with his hips in the space between her thighs, his groin toward the vaginal opening on the front of her pelvis, and his chest toward her chest.';

const ENTRY_ACT = /进入|抽送|抽插|没入|插入|挺入|送入|顶入/u;
const VULVA_ORAL = /舔|舌尖|舌面|舌头|分开阴唇/u;

/** 舔或舌在阴唇上，原文没有进入。这一拍不把腹股沟对准穴口。 */
export const isVulvaOralWithoutEntry = (source: string): boolean => {
  const text = String(source || '');
  return VULVA_ORAL.test(text) && !ENTRY_ACT.test(text);
};

const REAR_ENTRY = /后入|从后面|跪伏|趴跪|趴着|跪到她身后|他留在她身后|他在她身后/u;

/** 翻成趴跪、跪到她身后时，这一拍的落点是后入。原文里的「从仰躺翻过去」只是她离开的姿势。 */
export const isRearEntry = (source: string): boolean => REAR_ENTRY.test(String(source || ''));

export const isSupineFaceToFace = (source: string, prompt: string): boolean => {
  const sourceText = String(source || '');
  if (isRearEntry(sourceText)) return false;
  const combined = `${sourceText}\n${prompt || ''}`;
  const supine = /仰躺|胸口朝上|后背贴着(?:床|垫)/u.test(combined);
  const between = /两腿之间|髋两侧|髋骨两侧/u.test(combined);
  return supine && between;
};

const rewriteRearEntrySide = (text: string): string => text
  .replace(/她身后这一侧/gu, '他身后')
  .replace(/留在她的背这一侧/gu, '留在她身后，胸口朝她的背')
  .replace(/背这一侧/gu, '她的背')
  .replace(/站在他身后这一侧/gu, '留在他身后')
  .replace(/on the side behind her/giu, 'behind her')
  .replace(/rear three-quarter(?: angle)?/giu, 'view from behind him')
  .replace(/斜后方/gu, '他身后')
  .replace(/四分之三/gu, '他身后')
  .replace(/骨盆前面的穴口/gu, '臀缝下端的穴口')
  .replace(/vaginal opening on the front of her pelvis/giu, 'vaginal opening at the lower end of her gluteal cleft')
  .replace(/opening on the front of her pelvis/giu, 'opening at the lower end of her gluteal cleft')
  .replace(/The camera looks across the line between their faces[^.]*\.?\s*His body remains between her thighs\.\s*His face remains toward her face\.?/giu, 'He remains behind her. His chest remains toward her back. His face remains toward the back of her neck.')
  .replace(/His face remains toward her face/giu, 'His face remains toward the back of her neck')
  .replace(/脸对着她的脸/gu, '脸朝她的后颈')
  .replace(/胸口对着她的胸口/gu, '胸口朝她的背')
  .replace(/[^。\n]{0,24}屁股正后方[^。\n]*/gu, H3_REAR_ENTRY_ALIGN_ZH)
  .replace(/髋留在她两腿之间/gu, H3_REAR_ENTRY_ALIGN_ZH)
  .replace(/跪在(?:她|[\u4e00-\u9fff]{1,12})两腿之间/gu, H3_REAR_ENTRY_ALIGN_ZH)
  .replace(/脊背弓在她上方/gu, H3_REAR_ENTRY_ALIGN_ZH)
  .replace(/覆在她上方/gu, H3_REAR_ENTRY_ALIGN_ZH)
  .replace(/his hips stay(?:ing)? between her thighs/giu, H3_REAR_ENTRY_ALIGN_EN)
  .replace(/hips remain(?:ing)? between her thighs/giu, H3_REAR_ENTRY_ALIGN_EN)
  .replace(/kneel(?:s|ing) on the bed surface between (?:her|[\u4e00-\u9fffA-Za-z0-9_']{1,24}'s) thighs/giu, H3_REAR_ENTRY_ALIGN_EN)
  .replace(/his (?:obese )?back arched above her/giu, H3_REAR_ENTRY_ALIGN_EN)
  .replace(/naked body over her above/giu, H3_REAR_ENTRY_ALIGN_EN)
  .replace(/directly behind her buttocks/giu, 'upright behind her, hips driving back and forth along the line of her spine')
  .replace(new RegExp(`${H3_REAR_ENTRY_ALIGN_ZH}(?:，${H3_REAR_ENTRY_ALIGN_ZH})+`, 'gu'), H3_REAR_ENTRY_ALIGN_ZH)
  .replace(new RegExp(`${H3_REAR_ENTRY_ALIGN_EN}(?:, ${H3_REAR_ENTRY_ALIGN_EN})+`, 'giu'), H3_REAR_ENTRY_ALIGN_EN);

const sourceLooksBetweenThighs = (source: string): boolean => /从两腿之间看/u.test(source);

export const supineBodyOrientationIssues = (source: string, prompt: string): string[] => {
  if (!isSupineFaceToFace(source, prompt)) return [];
  const text = String(prompt || '');
  const issues: string[] = [];
  const ankleHeld = isAnkleHeldSpread(source) || isAnkleHeldSpread(text);
  if (!ankleHeld && (!text.includes('膝只朝她自己的臀弯') || !text.includes('小腿从这侧膝头折回她自己的臀'))) {
    issues.push('膝只朝她自己的臀弯，小腿从这侧膝头折回她自己的臀');
  }
  if (/(?<!这侧)膝窝朝向床面|脚留在膝头远离她胸口|小腿折向这条大腿的后侧|小腿从这侧膝头向下连到这只脚后跟|脚后跟留在她自己的髋|双腿不朝胸口的反面/u.test(text)) {
    issues.push('删掉小腿向下、脚后跟在髋侧、双腿不朝胸口的反面');
  }
  if (/直直挺立/u.test(text.replace(/不把肉棒写成直直挺立/gu, ''))) {
    issues.push('肉棒只连在这名男性自己的腹股沟上，龟头对着她骨盆前面的穴口');
  }
  const showsContact = /穴口|阴唇|肉棒|阴茎/u.test(text);
  if (showsContact && !isVulvaOralWithoutEntry(source) && (!text.includes('肉棒只连在这名男性自己的腹股沟上') || !text.includes('他的腹股沟对着她骨盆前面的穴口'))) {
    issues.push('他的腹股沟对着她骨盆前面的穴口，肉棒只连在这名男性自己的腹股沟上');
  }
  if (!sourceLooksBetweenThighs(source) && /与(?:相接处|穴口)齐平|画面中央是[^。\n]{0,24}(?:相接|骨盆)|俯向两人相接的骨盆/u.test(text)) {
    issues.push('他看着她，眼睛留在她的眼睛上。两腿之间只写他的髋');
  }
  return issues;
};

const appendBeforeMusic = (text: string, sentence: string): string => {
  if (text.includes(sentence)) return text;
  const music = text.search(/\n(?:non_diegetic_music|overall_soundscape)\s*:/iu);
  const english = /[A-Za-z]/.test(sentence);
  const place = (head: string): string => {
    if (english) {
      const trimmed = head.trimEnd();
      const stop = /[.。]$/u.test(trimmed) ? '' : '.';
      return `${trimmed}${stop} ${sentence}`;
    }
    return `${head}${head.endsWith('。') ? '' : '。'}${sentence}`;
  };
  if (music > 0) return `${place(text.slice(0, music))}\n${text.slice(music).replace(/^\n/u, '')}`;
  return place(text);
};

/** beside / 侧面 / 床侧 / 大腿外侧把膝放到腿外面。他的双膝留在两腿之间的内侧。 */
const rewriteLateralMan = (text: string): string => text
  .replace(/双膝留在床面上[、，]留在她髋的两侧/gu, '双膝留在床面上，一膝在她左大腿内侧，一膝在她右大腿内侧，人留在她两腿之间')
  .replace(/留在她髋的两侧/gu, '留在她两腿之间，一膝在她左大腿内侧，一膝在她右大腿内侧')
  .replace(/小腿折向(?:她|他)?自己的臀/gu, '小腿从这侧膝头折回她自己的臀')
  .replace(/他的胸口留在她的胸口这一侧/gu, '他的胸口对着她的胸口')
  .replace(/他的脸留在她的脸这一侧/gu, '他的脸对着她的脸')
  .replace(/两人脸连线的侧面/gu, '从两人脸的连线横看过去')
  .replace(/(?:his |both )?knees remain(?:ing)? (?:on the bed )?beside (?:her |[\u4e00-\u9fffA-Za-z0-9_']{1,32}'s )hips/giu, 'knees remain on the bed, one knee on the inner side of her left thigh and one knee on the inner side of her right thigh, and his hips remain between her thighs')
  .replace(/\bkneel(?:s|ing)? (?:on the bed )?beside her\b/giu, 'kneels on the bed in the space between her thighs')
  .replace(/To the side of the bed and slightly behind(?: it)?/giu, 'The camera looks across the line between their faces')
  .replace(/standing straight up(?: from (?:his|the) groin)?/giu, 'aimed from his groin toward the vaginal opening on the front of her pelvis')
  .replace(/The camera stays beside the line between (?:their faces|them)/giu, 'The camera looks across the line between their faces and keeps both faces in the frame. His body remains between her thighs')
  .replace(/Beside the line between their faces/g, 'The camera looks across the line between their faces')
  .replace(/his face from the side/giu, 'his face toward her face')
  .replace(/站在两人连线的侧面/gu, '从两人脸的连线横看过去，他的人留在她两腿之间')
  .replace(/to the side of the bed(?: and slightly behind(?: it)?)?/giu, 'across the line between their faces')
  .replace(/heel(?:s)? remain(?:s|ing)? on the bed beside her (?:own )?hips?/giu, 'heel remains on the bed against her own buttock')
  .replace(/beside her hips/giu, (match, offset, whole) => (/heel|foot|shin|calf/i.test(whole.slice(Math.max(0, offset - 48), offset)) ? match : 'in the space between her thighs'))
  .replace(/一膝在她左大腿外侧/gu, '一膝在她左大腿内侧')
  .replace(/一膝在她右大腿外侧/gu, '一膝在她右大腿内侧')
  .replace(/outside her (left|right) thigh/giu, 'on the inner side of her $1 thigh')
  .replace(/这个姓名只留在画面的一侧/gu, '他的人留在她两腿之间，两张脸都留在画面里')
  .replace(/镜头[：:，、\s]*床侧[，、]?/gu, '摄影机从两人脸的连线横看过去，两张脸留在画面中央。')
  .replace(/床侧/gu, '从两人脸的连线横看过去')
  .replace(/画面中央是[^。\n]{0,24}(?:交合|相接)[^。\n]*/gu, '画面中央是两张脸，他的人留在她两腿之间')
  .replace(/相接处(?:在|位于)画面(?:下方)?[^。\n]*/gu, '两张脸留在画面中央，他的人留在她两腿之间')
  .replace(/从腹股沟处挺立/gu, '从他的腹股沟水平连到穴口')
  .replace(/俯身的上半身/gu, '跪在她两腿之间的上半身，脸对着她的脸')
  .replace(/(?:The )?camera at the bedside(?:,? and slightly behind)?/giu, 'The camera looks across the line between their faces. Both faces remain at the center of the frame. His body remains between her thighs')
  .replace(/\bover her\b/giu, 'kneels in the space between her thighs')
  .replace(/standing erect(?: from his groin)?/giu, 'runs level from his groin to the vaginal opening on the front of her pelvis')
  .replace(/hips? (?:begin to |suddenly )?sinks? forward/giu, 'hips travel a short distance toward her pelvis while both knees remain on the bed')
  .replace(/(?:At the center of the frame is the place where the two bodies join|the contact (?:where the glans presses the vaginal opening )?at the lower center of the frame)/giu, 'Both faces remain at the center of the frame and his body remains between her thighs');

const insertOnce = (text: string, sentence: string, anchor: RegExp): string => {
  if (text.includes(sentence)) return text;
  const matched = anchor.exec(text);
  if (!matched) return `${text}${text.endsWith('\n') ? '' : '\n'}${sentence}`;
  const at = matched.index + matched[0].length;
  const glue = text[at] === '。' ? '' : '。';
  return `${text.slice(0, at)}${glue}${sentence}${text.slice(at)}`;
};

const FACE_AT_PELVIS = /脸埋|胸口朝[\u4e00-\u9fff]{1,8}下身|lower body|face buried|suck(?:s|ing)? [^.]{0,40}clitoris|舌面贴着[^。]{0,12}阴/iu;

/**
 * 「在她腿间」加上「胸口朝下身」，海螺会把他的身子放在她的小腹上。
 * 脸留在骨盆前面时，人留在两腿之间的空处，小腹离开她的小腹。
 */
export const rewriteFaceBetweenThighs = (text: string): string => {
  if (!FACE_AT_PELVIS.test(text)) return text;
  let next = text;
  next = next.replace(/([\u4e00-\u9fff]{2,6})的胸口朝([\u4e00-\u9fff]{2,8})下身(?:，脸(?:仍)?埋(?:入|在)[^，。]{0,24})?/gu, '$1留在$2两腿之间的空处，人在$2骨盆外侧，小腹离开$2的小腹，脸留在$2骨盆前面');
  next = next.replace(/胸口朝([\u4e00-\u9fff]{2,8})下身(?:，脸(?:仍)?埋(?:入|在)[^，。]{0,24})?/gu, '人留在$1两腿之间的空处，小腹离开$1的小腹，脸留在$1骨盆前面');
  next = next.replace(/([\u4e00-\u9fff]{2,6})仍在她腿间，脸埋入[\u4e00-\u9fff]{2,8}双腿之间/gu, '$1留在她两腿之间的空处，人在她骨盆外侧，小腹离开她的小腹，脸留在她骨盆前面');
  next = next.replace(/在([\u4e00-\u9fff]{2,8})腿间，脸埋入\1双腿之间/gu, '留在$1两腿之间的空处，人在$1骨盆外侧，小腹离开$1的小腹，脸留在$1骨盆前面');
  next = next.replace(/脸(?:仍)?埋(?:入|在)[^，。]{0,24}/gu, '脸留在她骨盆前面，人留在她两腿之间的空处，小腹离开她的小腹');
  next = next.replace(/在她腿间/gu, '留在她两腿之间的空处，人在她骨盆外侧，小腹离开她的小腹');
  next = next.replace(/chest (?:is |remains )?toward [^.]{0,48}?lower body(?:, his face (?:still )?buried between [^.]{0,48}?(?:legs|thighs))?/giu, 'abdomen remains off her abdomen, and he remains in the open space between her thighs, past her pelvis, his face at the front of her pelvis');
  next = next.replace(/face (?:still )?buried between [^.]{0,48}?(?:legs|thighs)/giu, 'face remains at the front of her pelvis, and he remains in the open space between her thighs, past her pelvis, his abdomen off her abdomen');
  next = next.replace(/\b(?:is|remains) between her legs\b/giu, 'remains in the open space between her thighs, past her pelvis, his abdomen off her abdomen');
  return next;
};

const ORAL_ON_HER_MOUTH = /含入|含着肉棒|含住肉棒|嘴含|into her mouth|her lips|penis entering her lips|shaft runs from his groin to her lips/iu;
const SECOND_MOUTH_AT_VULVA = /腿间|两腿之间|阴蒂|吮吸|sucking|骨盆前面|face at the front of her pelvis|脸在画面下方|bottom of the frame|buried/iu;

/**
 * 她的嘴含着一名男性的肉棒，另一名男性的嘴还在她的阴蒂上。
 * 含肉棒的成稿不把第二张嘴留在同一镜里。
 */
export const separateSimultaneousMouths = (source: string, prompt: string): string => {
  const combined = `${source}\n${prompt}`;
  if (!ORAL_ON_HER_MOUTH.test(combined) || !SECOND_MOUTH_AT_VULVA.test(combined)) return prompt;
  let next = prompt;
  next = next.replace(/持续吮吸/gu, '舌留在她的阴蒂上');
  next = next.replace(/sucking continuously/giu, 'his tongue remains on her clitoris');
  next = next.replace(/脸(?:仍)?埋(?:入|在)[^，。]{0,40}/gu, '舌留在她的阴蒂上，脸留在这一镜外面');
  next = next.replace(/的脸在画面下方/gu, '的脸留在这一镜外面，舌留在她的阴蒂上');
  next = next.replace(/脸在画面下方/gu, '脸留在这一镜外面，舌留在她的阴蒂上');
  next = next.replace(/脸留在(?:她|[\u4e00-\u9fff]{2,8})骨盆前面/gu, '舌留在她的阴蒂上，脸留在这一镜外面');
  next = next.replace(/face (?:still |remains )?buried between [^.]{0,80}/giu, 'tongue remains on her clitoris and his face stays out of this frame');
  next = next.replace(/face at the bottom of the frame/giu, 'face stays out of this frame and his tongue remains on her clitoris');
  next = next.replace(/his face at the front of her pelvis/giu, 'his tongue remains on her clitoris and his face stays out of this frame');
  return next;
};

/** 覆在她上方、沿胸口轴线，会让他的重量落在她的小腹上。跪姿和水平茎身始终改写。 */
const rewriteSupineSeat = (text: string): string => text
 .replace(/沿两人胸口相对的轴线/gu, '水平从他的腹股沟连到她骨盆前面的穴口，根留在他的腹股沟')
 .replace(/沿两人胸口/gu, '水平从他的腹股沟连到穴口')
 .replace(/覆压在她两腿之间的空处/gu, '跪在她两腿之间的床面上，双膝留在床面上，一膝在她左大腿内侧，一膝在她右大腿内侧，重量留在他自己的双膝上，髋留在她两腿之间的空处，小腹离开她的小腹')
 .replace(/覆在她两腿之间/gu, '跪在她两腿之间的床面上，重量留在他自己的双膝上，小腹离开她的小腹')
 .replace(/覆压在上方/gu, '跪在她两腿之间的床面上，重量留在他自己的双膝上')
 .replace(/覆在她上方/gu, '跪在她两腿之间的床面上，重量留在他自己的双膝上')
 .replace(/保持覆压姿态/gu, '保持跪姿，重量留在他自己的双膝上')
 .replace(/继续压着她/gu, '继续跪着，重量留在他自己的双膝上')
 .replace(/腰部猛然往前一沉/gu, '髋沿身体轴向前送出一小段，双膝仍留在床面上')
 .replace(/腰部开始向前沉/gu, '髋沿身体轴向前送出一小段，双膝仍留在床面上')
 .replace(/press(?:es|ing) over the open space between her thighs/giu, 'kneels on the bed in the space between her thighs, his weight on his own knees, his hips between her thighs, his face toward her face')
 .replace(/press(?:es|ing) over the space between her thighs/giu, 'kneels on the bed in the space between her thighs, his weight on his own knees, his hips between her thighs, his face toward her face')
 .replace(/press(?:es|ing) above her/giu, 'kneels on the bed in the space between her thighs')
 .replace(/extends from his own groin along the axis of their facing chests toward/giu, 'runs level from his groin to')
 .replace(/along the axis where their chests face each other toward/giu, 'runs level from his groin to')
 .replace(/along the axis of their facing chests/giu, 'level from his groin to the vaginal opening at the height of her pelvis, the base remaining at his groin')
 .replace(/over the empty space between her thighs/giu, 'kneeling on the bed in the space between her thighs, his weight on his own knees, his hips between her thighs, his abdomen off her abdomen')
 .replace(/over the space between her thighs/giu, 'kneeling on the bed in the space between her thighs, his weight on his own knees, his hips between her thighs, his abdomen off her abdomen')
 .replace(/keeps pressing over her/giu, 'keeps kneeling with his weight on his own knees')
 .replace(/keeps his position over her/giu, 'keeps kneeling with his weight on his own knees')
 .replace(/is over her above/giu, 'kneels on the bed in the space between her thighs with his weight on his own knees')
 .replace(/is over her/giu, 'kneels on the bed in the space between her thighs with his weight on his own knees')
 .replace(/his waist beginning to sink forward/giu, 'his hips travel a short distance toward her pelvis while both knees remain on the bed')
 .replace(/waist suddenly sinks forward/giu, 'hips travel a short distance toward her pelvis while both knees remain on the bed');


const applyAnkleSpreadChain = (text: string, insert = false): string => {
  let next = text.split(SUPINE_KNEE_BODY_SENTENCE).join('');
  next = next.split(SUPINE_KNEE_BODY_SENTENCE_EN).join('');
  next = next.replace(/The knee bends only back toward her own buttock\.\s*/giu, '');
  next = next.replace(/The shin folds from that knee back to (?:that|her own) buttock, and the heel remains on the bed against it\.\s*/giu, '');
  next = next.replace(/The front of the knee remains toward the ceiling\.\s*/giu, '');
  next = next.replace(/画面下方[^；。]{0,48}[；。]?/gu, '摄影机留在案面侧面，看见她的侧脸和膝头。');
  next = next.replace(/At the bottom of the frame (?:are|is) [^.]{0,140}/giu, 'The camera stays beside the desk and sees the side of her face and the front of her knee.');
  next = next.replace(/摄影机从两人脸的连线横看过去，两张脸留在画面中央。他的人留在她两腿之间。他的脸对着她的脸。/gu, '');
  next = next.replace(/The camera looks across the line between their faces and keeps both faces in the frame\. His body remains between her thighs\. His face remains toward her face\.\s*/giu, '');
  next = next.replace(/。，/gu, '。');
  if (!insert) return next;
  if (/她|膝|脚踝|仰躺/u.test(next) && !next.includes('连到他手里的这只脚踝')) {
    next = insertOnce(next, ANKLE_SPREAD_KNEE_SENTENCE, /脚踝/u);
  }
  if (/[A-Za-z]/.test(next) && !/shin runs from that knee to the ankle in his hand/iu.test(next)) {
    next = appendBeforeMusic(next, ANKLE_SPREAD_KNEE_SENTENCE_EN);
  }
  return next;
};

const rewriteOnAxisCamera = (text: string): string => text
 .replace(/与(?:相接处|穴口)齐平/gu, '从两人脸的连线横看过去')
 .replace(/俯向两人相接的骨盆处/gu, '他看着她，眼睛留在她的眼睛上')
 .replace(/画面中央是(?:两人)?相接(?:的骨盆)?处/gu, '他看着她，眼睛留在她的眼睛上')
 .replace(/床侧偏[下后]/gu, '从两人脸的连线横看过去')
 .replace(/后背朝向?镜头/gu, '脸对着她的脸，胸口对着她的胸口')
 .replace(/观众可见他的后背和髋部/gu, '两张脸都留在画面里，他的人留在她两腿之间')
 .replace(/双腿分开占据画面下半/gu, '脸留在画面里')
 .replace(/占据画面下半/gu, '留在画面里')
 .replace(/面朝画面下方/gu, '面朝她，脸留在画面里')
 .replace(/在画面下方仰面朝上/gu, '仰躺，脸留在画面里')
 .replace(/仰躺在画面下方/gu, '仰躺，脸留在画面里')
 .replace(/画面中央是两人相接的髋部与她绷紧的小腹/gu, '两张脸都留在画面里，他的人留在她两腿之间')
 .replace(/画面中央是两人相对的脸与胸腹/gu, '两张脸都留在画面里，他的人留在她两腿之间')
 .replace(/脸在画面下方朝上/gu, '脸留在画面里')
 .replace(/脸在画面下方/gu, '脸留在画面里')
 .replace(/跪在她上方/gu, '跪在她两腿之间的床面上')
 .replace(/his back toward the camera(?: side)?/giu, 'his chest toward her chest and his face toward her face')
 .replace(/his back on the side away from the camera/giu, 'his face toward her face')
 .replace(/his back and hips visible to the viewer/giu, 'both faces remain in the frame and his body remains between her thighs')
 .replace(/face at the lower part of the frame/giu, 'face in the frame with his face')
 .replace(/slightly behind and slightly above the bed surface/giu, 'across the line between their faces')
 .replace(/Beside the bed, slightly behind/giu, 'The camera looks across the line between their faces')
 .replace(/occupying the lower (?:half|part) of the frame/giu, 'in the frame with his face')
 .replace(/facing toward the lower part of the frame/giu, 'facing her, his face in the frame with her face')
 .replace(/in the lower part of the frame/giu, 'in the frame with his face')
 .replace(/At the center of the frame are the junction of their hips and her taut lower belly/giu, 'Both faces remain in the frame and his body remains between her thighs')
 .replace(/At the center of the frame are their facing faces and chests and bellies/giu, 'Both faces remain in the frame and his body remains between her thighs')
 .replace(/From behind and to (?:one |the )?side of the bed[^.]*/giu, 'The camera looks across the line between their faces')
 .replace(/shins folded toward (?:her|his) own buttocks/giu, 'the shin folds from that knee back to her own buttock, and the heel remains on the bed against it')
 .replace(/bears down/giu, 'kneels on the bed in the space between her thighs with his weight on his own knees')
 .replace(/从两人脸的连线横看过去，从两人脸的连线横看过去/gu, '从两人脸的连线横看过去')
 .replace(/近景/gu, (match, offset, whole) => {
    const around = whole.slice(Math.max(0, offset - 80), offset + 80);
    return /相接|骨盆|穴口/u.test(around) ? '中景' : match;
  });

/** Rewrite a newly generated prompt. Saved prompts are not passed through here.
 * Shot fields pass insertSentences false so a face close-up does not gain a body essay.
 */
const REAR_POSE_IDS = new Set(['wall', 'standing_behind', 'seated_behind', 'spooning', 'prone', 'doggy']);

export const repairSupineBodyOrientation = (source: string, prompt: string, insertSentences = true): string => {
  if (selectH3Combat(source)) return applyH3CombatPlacement(source, String(prompt || ''));
  const pose = selectH3Pose(source);
  if (pose && pose.id !== 'missionary') {
    let text = applyH3PosePlacement(source, String(prompt || ''));
    if (REAR_POSE_IDS.has(pose.id) || isRearEntry(source)) text = rewriteRearEntrySide(text);
    return separateSimultaneousMouths(source, rewriteFaceBetweenThighs(text));
  }
  if (isRearEntry(source)) return separateSimultaneousMouths(source, rewriteFaceBetweenThighs(rewriteRearEntrySide(String(prompt || ''))));
  if (!isSupineFaceToFace(source, prompt)) return separateSimultaneousMouths(source, prompt);
  let text = String(prompt || '');
  text = text.split('她的两条大腿从她自己的髋分向两侧，膝头留在他的髋两侧。膝盖正面留在胸口朝上的这一侧，朝向天花板。这只脚的脚后跟留在床面上、留在她自己的髋旁。小腿从这侧膝头向下连到这只脚后跟。').join(SUPINE_KNEE_BODY_SENTENCE);
  text = text.split('Each of her thighs spreads to either side of his hips. The front of each knee remains toward the ceiling, on the same side as her chest. Each heel remains on the bed beside her own hip. The shin runs downward from that knee to that heel.').join(SUPINE_KNEE_BODY_SENTENCE_EN);
  text = text.replace(/双腿不朝胸口的反面[。，]?/gu, '');
  text = text.replace(/膝窝朝向这一拍已经接触的那一面[。，]?/gu, '');
  text = text.replace(/(?<!这侧)膝窝朝向床面/gu, '膝盖正面朝向天花板');
  text = text.replace(/脚留在膝头远离她胸口的那一侧/gu, '脚后跟留在床面上，贴着她自己的臀这一侧');
  text = text.replace(/小腿从这侧膝头向下连到这只脚后跟/gu, '小腿从这侧膝头折回她自己的臀');
  text = text.replace(/这只脚的脚后跟留在床面上、留在她自己的髋旁/gu, '脚后跟留在床面上，贴着她自己的臀这一侧');
  text = text.replace(/脚后跟留在床面上[，、]留在她自己的髋(?:旁|两侧)/gu, '脚后跟留在床面上，贴着她自己的臀这一侧');
  text = text.replace(/小腿折向这条大腿的后侧/gu, '小腿从这侧膝头折回她自己的臀');
  text = text.replace(/小腿折向她自己的臀/gu, '小腿从这侧膝头折回她自己的臀');
  text = text.replace(/膝只朝她自己的臀这一侧弯。?/gu, '');
  text = text.replace(/他的臀留在他腹股沟后面、朝向他自己的脚后跟。?/gu, '');
  text = text.replace(/小腿折在他的髋后，?/gu, '');
  text = text.replace(/他的后背留在远离镜头的那一侧/gu, '他的脸对着她的脸');
  text = text.replace(/不把肉棒写成直直挺立，不把摄影机写到与相接处齐平，也不把相接的骨盆铺满画面。/gu, '');
  text = text.replace(/不再写脚朝她的脸、朝镜头或在空中摇晃。/gu, '');
  text = text.replace(/不译成 presses down[^。]*。?/gu, '');
  text = text.split(LEGACY_PRESS_DOWN_EN).join(SUPINE_PELVIS_BODY_SENTENCE_EN);
  text = text.split(LEGACY_PRESS_DOWN_EN_OPEN).join(`${SUPINE_BETWEEN_THIGHS_EN} His groin remains toward the vaginal opening on the front of her pelvis, at the same height as that opening. His chest remains toward her chest.`);
  text = text.split(LEGACY_PRESS_DOWN_CN).join('');
  text = text.replace(/他覆压而下[，。]?/gu, '');
  text = text.replace(/直直挺立/gu, PENIS_AXIS);
  text = rewriteSupineSeat(text);
  if (!sourceLooksBetweenThighs(source)) text = rewriteOnAxisCamera(text);
  text = rewriteLateralMan(text);
  const ankleHeld = isAnkleHeldSpread(source) || isAnkleHeldSpread(text);
  if (ankleHeld) text = applyAnkleSpreadChain(text);
  if (!insertSentences) return separateSimultaneousMouths(source, text);
  const chineseProse = /她|镜头|膝|腹股沟|穴口|仰躺/u.test(text);
  if (!ankleHeld && chineseProse && !text.includes('从两人脸的连线横看过去')) {
    text = appendBeforeMusic(text, '摄影机从两人脸的连线横看过去，两张脸留在画面中央。他的人留在她两腿之间。他的脸对着她的脸。');
  }
  if (!ankleHeld && /[A-Za-z]/.test(text) && !/looks across the line between their faces/iu.test(text)) {
    text = appendBeforeMusic(text, 'The camera looks across the line between their faces and keeps both faces in the frame. His body remains between her thighs. His face remains toward her face.');
  }
  const oral = isVulvaOralWithoutEntry(source);
  if (oral) text = rewriteOralPlacement(text);
  if (ankleHeld) {
    text = applyAnkleSpreadChain(text, true);
  } else if (chineseProse) {
    text = insertOnce(text, SUPINE_KNEE_BODY_SENTENCE, /两膝被分向两侧|膝头留在他的髋骨两侧|膝头留在他的髋两侧|两腿之间的空处|折回她自己的臀/u);
    if (oral) text = insertOnce(text, SUPINE_ORAL_PELVIS_SENTENCE, /骨盆前面|阴唇|舌|两腿之间/u);
    else if (/穴口|阴唇|肉棒|阴茎/u.test(text)) {
      text = insertOnce(text, SUPINE_PELVIS_BODY_SENTENCE, /穴口|阴唇|肉棒/u);
    }
  }
  if (oral && /[A-Za-z]/.test(text) && !/face remains at the front of her pelvis/iu.test(text)) {
    text = `${text}${/[.。]$/u.test(text.trim()) ? '' : '.'} ${SUPINE_ORAL_PELVIS_SENTENCE_EN}`;
  } else if (!oral && /vaginal|penis|labia|groin/iu.test(text) && !/off her abdomen/iu.test(text)) {
    text = `${text}${/[.。]$/u.test(text.trim()) ? '' : '.'} ${SUPINE_PELVIS_BODY_SENTENCE_EN}`;
  }
  return separateSimultaneousMouths(source, rewriteFaceBetweenThighs(text));
};

const rewriteOralPlacement = (text: string): string => {
  let next = text;
  next = next.replace(/他的腹股沟对着她骨盆前面的穴口(?:，并留在这个穴口的同一高度)?。?/gu, '');
  next = next.replace(/并留在这个穴口的同一高度。?/gu, '');
  next = next.replace(/对准时龟头对着她骨盆前面的穴口。?/gu, '');
  next = next.replace(/进入后肉棒从他的腹股沟(?:水平)?连到这个穴口[^。]*。?/gu, '');
  next = next.replace(/龟头对着她骨盆前面的穴口。?/gu, '');
  next = next.replace(/髋留在她骨盆这一高度[、，]?(?:两腿之间)?(?:的空处)?[。，]?/gu, '');
  next = next.replace(/一膝在她左大腿内侧，一膝在她右大腿内侧/gu, '留在她膝头靠近她脚的那一侧');
  next = next.replace(/His groin remains toward the vaginal opening on the front of her pelvis(?:, at the same height as that opening)?\.?\s*/giu, '');
  next = next.replace(/Before entry the glans remains aimed at that opening\.?\s*/giu, '');
  next = next.replace(/After entry the shaft runs(?: level)? from his groin to that opening[^.]*.?\s*/giu, '');
  next = next.replace(/at the height of her pelvis, facing her\.?\s*/giu, 'facing her. ');
  next = next.replace(/His hips remain between her thighs at the height of her pelvis[^.]*.?\s*/giu, 'His hips remain between her thighs. ');
  return next;
};
