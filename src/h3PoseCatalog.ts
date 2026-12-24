import { H3_REAR_ENTRY_ALIGN_EN, H3_REAR_ENTRY_ALIGN_ZH } from './h3RearEntryPose';

/** One H3 body placement. The first matching pose wins.
 * Oral, hands, friction and solo come before insertion.
 * Rear comes before face-to-face. The woman on top comes before face-to-face.
 * Touch is only used when nothing else matches.
 */

export interface H3Pose {
  id: string;
  alignZh: string;
  alignEn: string;
  test: RegExp;
}

const pose = (id: string, test: RegExp, alignZh: string, alignEn: string): H3Pose => ({ id, test, alignZh, alignEn });

export const H3_POSES: H3Pose[] = [
  pose('sixtynine', /69|六九|头脚相反/u, '两人头脚相反，嘴各自留在对方胯部', 'they lie inverted, each mouth at the other crotch'),
  pose('rimming', /舔肛|舔后庭|从后面舔/u, '她趴跪，他跪在她身后，舌留在她的后庭', 'she is on her hands and knees and his tongue stays at her anus'),
  pose('cunnilingus', /舔阴|舔她的阴|舌(?:头|尖)?(?:舔|留在).{0,8}(?:阴|穴)/u, '她仰躺，他留在她两腿之间的空处，人在她骨盆外侧，小腹离开她的小腹，脸留在她骨盆前面，舌留在她骨盆前面的阴唇上', 'she lies on her back. He remains in the open space between her thighs, past her pelvis, his abdomen off her abdomen, his face at the front of her pelvis, his tongue on the labia at the front of her pelvis'),
  pose('blowjob', /口交|含入|嘴含|含着肉棒|含住肉棒/u, '她跪在他身前，嘴含着肉棒，头沿肉棒来回，一只手留在根上', 'she kneels in front of him, her mouth on his penis, her head moving along it, one hand at the base'),
  pose('mutual_hands', /互相用手|彼此用手|两只手都在对方/u, '两人面对，各有一只手留在对方胯部，同时来回', 'each has one hand at the other crotch and both stroke'),
  pose('fingering', /手指进出|两指|指奸/u, '两指在她体内进出，拇指留在阴蒂上', 'two fingers move in and out and the thumb stays on her clitoris'),
  pose('rubbing', /揉阴|手指揉|在外面揉/u, '手指在她阴部外面小圈揉', 'fingers rub her vulva in small circles'),
  pose('handjob', /手交|手(?:握|套|撸)着?肉棒|沿肉棒来回/u, '一只手沿肉棒上下来回', 'one hand strokes along the penis'),
  pose('tribadism', /磨镜|下身对着磨/u, '两人下身贴着，腿交叠，前后磨', 'their vulvas stay pressed together and they grind'),
  pose('frottage', /胯贴胯|贴着磨/u, '两人面对面，胯贴着胯，对磨', 'they stand chest to chest and grind crotch to crotch'),
  pose('intercrural', /腿间不进入|夹在腿间不进/u, '肉棒从后面夹在她腿间，不进入，前后送', 'his penis stays between her thighs from behind and moves back and forth'),
  pose('footjob', /足交|用脚/u, '她的双脚夹着肉棒，上下来回', 'her feet hold his penis and stroke up and down'),
  pose('thighjob', /腿交|大腿之间夹/u, '她的大腿并拢，肉棒夹在大腿之间前后送', 'her thighs stay closed around his penis and he moves back and forth'),
  pose('titfuck', /乳交|胸之间/u, '她把胸并拢夹着肉棒，胸上下来回', 'her breasts stay around his penis and her chest moves up and down'),
  pose('masturbate_m', /他自己用手|他自慰/u, '他自己的手沿自己的肉棒上下', 'he strokes his own penis'),
  pose('masturbate_f', /她自己用手|她自慰/u, '她自己的手留在自己两腿之间', 'her own hand stays between her own thighs'),
  pose('mutual_watch', /对着看各自|看着对方自慰/u, '两人对着看，各自用手，身体不贴上', 'they face each other and each touches only their own body'),
  pose('wall', /撑墙|扶着墙|手撑着墙/u, '她双手撑墙，他贴在她背后，髋沿她的身体前后送', 'she braces both hands on the wall and he stands behind her, hips driving along her body'),
  pose('standing_behind', /站着前倾|弯腰站着.{0,8}后面|站立后入/u, '她站着前倾，手撑着承重面，他站在她身后，髋前后送', 'she stands bent forward and he stands behind her, hips driving back and forth'),
  pose('seated_behind', /背对他坐|坐在他腿上背对/u, '他坐着，她背对他坐在他腿上，她的髋一起一落', 'she sits in his lap facing away and her hips rise and drop'),
  pose('spooning', /同向侧卧|侧卧.{0,6}他在她背后/u, '她侧卧，他贴在她背后，胸口贴她的背，髋沿她的身体前后送', 'they lie on their sides facing the same way, his chest against her back'),
  pose('prone', /趴平|肚子贴着床|整个人趴/u, '她肚子贴着床面趴平，他贴在她背上，髋沿着她的脊柱前后送', 'she lies flat face down and he lies over her back, hips driving along her spine'),
  pose('doggy', /后入|趴跪|跪到她身后|他在她身后|他留在她身后/u, H3_REAR_ENTRY_ALIGN_ZH, H3_REAR_ENTRY_ALIGN_EN),
  pose('reverse_cowgirl', /背对他跨|反向骑|面对他的脚/u, '他仰躺，她跨在他髋上，背对他，髋一起一落', 'he lies face up and she straddles his hips facing his feet, rising and dropping'),
  pose('cowgirl', /女上|跨坐|跨在他(?:身上|髋上)|她在他身上/u, '他仰躺，她跨在他髋上跪直，面对他，髋一起一落', 'he lies face up and she straddles his hips facing him, rising and dropping'),
  pose('mating_press', /折腿压肩|腿压向肩/u, '她仰躺，腿折向自己的肩，他跪在她上方，髋沿她的身体前后送', 'her legs stay folded toward her shoulders and his hips drive along her body'),
  pose('missionary_knees', /腿环(?:在)?他的腰|双腿勾着他/u, '她仰躺，腿环在他腰上，他的胸口贴她的胸口，髋贴她的髋，沿她的身体前后送', 'her legs stay around his waist, chest to chest and hips to hips'),
  pose('edge', /床边|髋在床沿|他站在她两腿间/u, '她的髋留在床沿，他站在她两腿之间，髋贴髋，沿她的身体前后送', 'her hips stay at the edge of the bed and he stands between her legs, hips to hips'),
  pose('carry_front', /面对面抱起|抱着她面对面/u, '他站着托着她的腿，她面对他，腿环在他腰上，胸口贴胸口', 'he holds her up facing him, her legs around his waist, chest to chest'),
  pose('carry', /从后面抱起|背后抱着她/u, '他从她身后把她抱起来，她的背贴着他的胸口，腿分在他臂上', 'he holds her up from behind, her back against his chest'),
  pose('standing_front', /站着面对面|站立面对面/u, '两人站着，胸口贴胸口，髋贴髋，她一条腿抬起', 'they stand chest to chest and hips to hips, one of her legs raised'),
  pose('lotus', /坐着面对面抱|面对面坐在腿上/u, '他坐着，她面对他坐在他腿上，腿环在他腰上，髋一起一落', 'she sits in his lap facing him, legs around his waist, rising and dropping'),
  pose('side_front', /面对面侧卧|侧卧面对/u, '两人侧卧面对，腿交叠，他的髋沿她的身体短距前后送', 'they lie on their sides facing each other, legs interlocked'),
  pose('missionary', /仰躺|胸口朝上|两腿之间/u, '她仰躺，他跪在她两腿之间，胸口贴她的胸口，髋贴她的髋，沿她的身体前后送', 'she lies face up and he kneels between her thighs, chest to chest and hips to hips'),
  pose('kiss', /嘴对嘴|亲嘴|亲吻/u, '两人嘴对嘴', 'their mouths stay together'),
  pose('neck_kiss', /亲脖子|吻锁骨|沿脖子亲/u, '他的嘴沿她的脖子和锁骨', 'his mouth stays along her neck and collarbone'),
  pose('breast_play', /含着乳|手在胸上|揉胸/u, '他的嘴和手留在她的胸上', 'his mouth and hands stay on her breasts'),
  pose('caress', /从肩摸到髋|手沿身体/u, '他的手从她的肩留到她的髋', 'his hands move from her shoulders to her hips'),
  pose('embrace', /紧紧抱|整个人贴着抱/u, '两人整个人贴着抱', 'their bodies stay pressed together full length'),
];

export const selectH3Pose = (source: string): H3Pose | null => {
  const text = String(source || '');
  return H3_POSES.find((item) => item.test.test(text)) || null;
};

/** 头侧含入和腿间舔弄是两个人的两处接触。含肉棒的那一镜不把腿间这张嘴画进来。 */
export const H3_FACE_BETWEEN_THIGHS_RULE = '同一拍里一名男性的肉棒连在他自己的腹股沟上、茎身伸到她的嘴唇，另一名男性的嘴还在她的小穴或阴蒂上时，两处接触都留下，两张嘴不进同一镜。头侧这名男性站在她头侧，茎身从他的腹股沟伸到她的嘴唇。腿间这名男性留在她两腿之间的空处，人在她骨盆外侧，小腹离开她的小腹，舌留在原文那一处，阴蒂或阴唇。含肉棒的这一镜只框她的嘴唇和这根肉棒。腿间这名男性的脸留在这一镜外面。不写他的脸在画面下方，也不写没有宾语的持续吮吸。英文写成 He remains in the open space between her thighs, past her pelvis, his abdomen off her abdomen. His tongue remains on her clitoris. This shot shows her lips and the penis. His face stays out of this frame.';

export const H3_POSE_CATALOG_RULE = `一拍只选下面一条，正文只写这一条的承重、朝向和贴住的部位。口、手、摩擦、一个人先于插入。后入先于面对面。女上先于面对面。碰触只在没有上面这些时用。同一拍已经有两处接触时，两处都写，不用含入这一条盖掉腿间那个人。${H3_FACE_BETWEEN_THIGHS_RULE}${H3_POSES.map((item) => `${item.id}：${item.alignZh}。英文写成 ${item.alignEn}`).join('。')}。`;

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');

const LEAK_ZH = /髋留在她两腿之间|跪在(?:她|[\u4e00-\u9fff]{1,12})两腿之间|屁股正后方|脊背弓在她上方/gu;
const LEAK_EN = /his hips stay(?:ing)? between her thighs|hips remain(?:ing)? between her thighs|kneel(?:s|ing) on the bed(?: surface)? between (?:her|[\u4e00-\u9fffA-Za-z0-9_']{1,24}'s) thighs|directly behind her buttocks/giu;

/** 含入和「仍在她腿间」同时在原文里时，腿间站位属于另一个人，不能换成她跪在身前。 */
const keepsHeadAndThighStations = (source: string, selected: H3Pose): boolean => (
  selected.id === 'blowjob'
  && /含入|含着|含住|嘴含/u.test(source)
  && /腿间|两腿之间/u.test(source)
);

/** Replace another pose's placement with the one pose this beat selected. */
export const applyH3PosePlacement = (source: string, prompt: string): string => {
  const selected = selectH3Pose(source);
  if (!selected || selected.id === 'missionary' || keepsHeadAndThighStations(source, selected)) return String(prompt || '');
  let text = String(prompt || '');
  text = text.replace(LEAK_ZH, selected.alignZh);
  text = text.replace(LEAK_EN, selected.alignEn);
  const zhRepeat = new RegExp(`${escapeRegExp(selected.alignZh)}(?:，${escapeRegExp(selected.alignZh)})+`, 'gu');
  const enRepeat = new RegExp(`${escapeRegExp(selected.alignEn)}(?:, ${escapeRegExp(selected.alignEn)})+`, 'giu');
  return text.replace(zhRepeat, selected.alignZh).replace(enRepeat, selected.alignEn);
};
