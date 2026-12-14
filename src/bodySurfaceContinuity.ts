/**
 * How a new H3 shot names a mirror, a pair of hands, and a nude groin.
 * Instructions for the writer. Saved prompts stay as they are.
 * The sentences after「写成」are the positive lines that enter the H3 body.
 */

export const WEAK_MIRROR_EXAMPLE =
  '地面、窗或镜子里是同一个人、同一套衣服。英文写成 The reflection is the same person in the same clothes. It is not a second body。';

export const MIRROR_POSE_EXAMPLE =
  '铜镜、窗玻璃和地面只映出镜外已经写成的那两个人，左右对调。英文写成 Her reflection moves across the glass。';

export const BODY_SURFACE_CONTINUITY_RULE = [
  '新写的正文里，铜镜、镜子、窗玻璃和能映出人的光面只映镜外已经写成的那两个人。先写镜外的身体，再写镜面。每人两条手臂、两条腿。每只手一个主人、一个接触点，前臂从这人的肩连到这只掌。同一人要同时托臀又托腿弯时，一只手留在臀上，另一只手留在腿弯，两条前臂各从肩连到掌。第三条手臂不出现。两条腿从各自的髋连到膝，再连到脚。脚留在这一拍已经写下的床面、地面或他的髋侧。',
  '换姿势按先后写。开场是原来的姿势，两条腿仍从髋连到脚。接着这只手撑在已经写出的那一处，重量移过去。停稳以后才是新姿势，两条腿仍从髋连到脚。跨坐和后入分成这两步，不写成同一个瞬间的两套身体。',
  '这一拍的身体只写一次。原文已经写了插入、抽送或还连着时，相接写在镜外的那两个人身上：他的肉棒连在他的腹股沟上，从他的腹股沟连到她两腿之间的阴唇。她的阴唇留在她的骨盆前面。英文写成 His penis remains attached at his groin. Her labia remain on the front of her pelvis。镜子只接在这两个人后面，写成玻璃上的反光，左右对调。英文写成 Her reflection moves across the glass。镜中的手是已经写在这两个人身上的那两只手。',
  '下身已经入画、盖住它的那一件已经离开该部位、这一拍的动作在胸口或嘴上时，写成他的肉棒连在他的腹股沟上，茎身连着根和龟头，这一截留在他自己的身体上。英文写成 His penis remains attached at his groin. The shaft joins that base to the glans. That length remains on his body。这一句只写着生。取景停在脸、胸口或腰以上、腹股沟不在画面里时，不写这根。',
].join('\n');

const MARKER = '镜中的手是已经写在这两个人身上的那两只手';

const WORN_ON_ENTRY = '身份句仍写进入时穿在身上的那一件。';

/** Opening look comes from the plot result that is still true. It is not copied from the previous prompt or the extra requirement. */
export const WARDROBE_STATE_SENTENCE = '第 1 镜按剧情已经走到的样子写一次人，接着只写这一拍的动作。后一镜接着这一个身体，不再把外貌和衣服重写一遍。开场样子是剧情里已经发生、并且这一镜还没有改回去的结果。衣着或赤裸、已经拿着的东西、已经打开或关上的门都留在这一次交代里，直到这一镜的情节自己改掉。本段正文只演这一段的新动作，不把已经演完的脱衣或穿衣再演一遍。人物身份的衣着只写 openingClothingFacts 里这个人的这一条。资料里的 outfit 和 anchor 只保留这套衣服的样子。这条是全身赤裸时，身份写这一条，不写资料服装的名称。衣裳、衣衫、衣服上的凌乱、残破、破烂、破损或油污是这套资料服装的状态，不是另一身衣裳。身份写正穿着这套，并写上已经破损的样子。只有原文写明换上另一件有名称的衣服时，才写那一件，不写资料服装的名称。这条是正穿着资料服装时，身份写正穿着，并写上这套的样子。画面风格只留光和质感。参考图锁脸和头发。参考图上的衣服是这套资料服装的样子。身份衣着仍只写 openingClothingFacts 的这一条。只有开场时那一件还在身上，才写它敞开或褪到某一处。';

const WORN_ON_ENTRY_EN = 'and the identity line keeps the piece worn on entry.';

const WARDROBE_STATE_SENTENCE_EN = 'The identity sentence states how that person looks at the opening of this shot: the face and hair, the clothes still on the body or the bare body, and the opening pose. That opening is the result the plot has already reached and has not changed. Clothes, an object still in the hand, and a door already open or shut stay in the entry until this shot changes them. This shot plays only its own new action and does not stage the earlier change again. The identity copies the one openingClothingFacts line for that person. The dossier outfit and anchor keep the look of that garment. When the line says the body is bare, the identity writes that line and leaves the dossier garment out. Torn, messy, ragged, or stained clothes with no new garment name are that dossier outfit in that state. The identity writes that the person is wearing it and includes the damage. Only a line that names a different garment leaves the dossier garment out. When the line says the person is wearing the dossier outfit, the identity writes that they are wearing it and includes that look. Picture style keeps only light and texture. The reference image keeps the face and hair. The clothes in the reference image are the look of that dossier outfit. An open collar is written only when that garment is still on the body at the opening.';

const OPENING_GARMENT_SENTENCE = '这一镜开场时那一件还在身上，才在开场和移动这件布之前的每一拍写它仍扣好、该部位留在这件布下面。开场时已经不在身上，身份按剧情里这一镜已经成立的样子写，不把这件写回去。';

const OPENING_COLLAR_SENTENCE = '先判定这一镜开场时这件衣服还在不在身上。开场时已经不在身上，身份按剧情里这一镜已经成立的样子写，不把已经不在身上的这件写回去。只有开场时这件还挂在身上、只是领口敞开或褪到某一处，才写敞开或褪到那个程度。';

const OPENING_COLLAR_SENTENCE_EN = 'When the opening of this shot already has that garment off the body, the identity names the bare body and the opening pose. An open collar or a garment lowered to the waist is written only when that garment is still on the body at the opening.';

/** Live writing rules only. Legacy preset text stays byte-for-byte. */
export const applyBodySurfaceContinuity = (text: string): string => {
  const replaced = text.split(WEAK_MIRROR_EXAMPLE).join(MIRROR_POSE_EXAMPLE)
   .split(WORN_ON_ENTRY).join(WARDROBE_STATE_SENTENCE)
   .split(WORN_ON_ENTRY_EN).join(WARDROBE_STATE_SENTENCE_EN)
   .split('参考图只提供这一个身体的脸和衣服').join('参考图只提供这一个身体的脸和头发。这一镜的衣着写在人物身份里')
   .split('正脸参考图锁住五官、衣服，以及这张图上的尾巴、兽耳、翅膀、角和爪。').join('正脸参考图锁住五官和头发，以及这张图上的尾巴、兽耳、翅膀、角和爪。这一镜的衣着写在人物身份里。')
   .split('参考图已经锁了脸和衣服时，后镜只写姓名、队列位置和这一镜的动作。').join('第 1 镜按剧情已经走到的样子写一次人，接着只写这一拍的动作。后一镜接着这一个身体，不再把外貌和衣服重写一遍。')
   .split('The reference image keeps the face and clothes of that body').join('The reference image keeps the face and hair of that body. The identity sentence names the clothes of this shot')
   .split('进入这一镜时，盖住该部位的那一件还扣着，开场和移动这件布之前的每一拍，这件仍扣好，该部位留在这件布下面，写在该人的正文里。').join(OPENING_GARMENT_SENTENCE)
   .split('进入这一镜时，盖住该部位的那一件还扣着，开场和移动这件布之前的每一拍，这件仍扣好，该部位留在这件布下面。').join(OPENING_GARMENT_SENTENCE)
   .split('领口已经敞开时，这一拍留着敞开的领口。原文是解开或半褪时，这件有名称的衣服停在这个程度。').join(OPENING_COLLAR_SENTENCE)
   .split('先判定这件衣服还在不在身上。已经脱光、全身赤裸，或额外要求写了全身脱光时，这件不在身上，不写仍穿着、衣襟敞开、裙摆还铺着、外袍还在、裤子褪到腰上。只有原文写明这件还挂在身上、只是领口敞开或褪到某一处时，才写敞开或褪到那个程度。').join(OPENING_COLLAR_SENTENCE)
   .split('When the collar is already open, that beat leaves the open collar as it is.').join(OPENING_COLLAR_SENTENCE_EN)
   .split('When the source, the previous shot, or the extra requirement already has the body bare, that garment is off the body. An open collar or a garment lowered to the waist is written only when the source keeps that garment on the body.').join(OPENING_COLLAR_SENTENCE_EN);
  return replaced.includes(MARKER) ? replaced : `${replaced}\n${BODY_SURFACE_CONTINUITY_RULE}`;
};
