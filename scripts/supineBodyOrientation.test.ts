import assert from 'node:assert/strict';
import { H3_COMBAT_MOVES, selectH3Combat } from '../src/h3CombatCatalog';
import { H3_POSES, selectH3Pose } from '../src/h3PoseCatalog';
import { stripLegacyVideoQuotaRules } from '../src/videoConversionRules';
import {
  repairSupineBodyOrientation,
  supineBodyOrientationIssues,
} from '../src/supineBodyOrientation';

const source = '水城雪风仰躺着，后背贴着床面，胸口朝上。两条大腿被分向两侧，膝头留在他的髋骨两侧。髋留在她两腿之间的空处。龟头对准骨盆前侧的穴口。';
const badPrompt = [
  '她仰躺床面中央，两膝被分向两侧，膝头留在他的髋骨两侧。',
  '床尾侧方，略高机位，俯向两人相接的骨盆处。中景。',
  '肉棒从腹股沟直直挺立，龟头抵在她穴口前。',
  '床侧偏下，与相接处齐平。近景。缓慢推近。画面中央是两人相接的骨盆处。',
].join('');

const issues = supineBodyOrientationIssues(source, badPrompt);
assert.ok(issues.some((issue) => issue.includes('膝盖正面留在胸口朝上')));
assert.ok(issues.some((issue) => issue.includes('腹股沟')));
assert.ok(issues.some((issue) => issue.includes('他看着她')));
assert.ok(issues.some((issue) => issue.includes('他的腹股沟对着她骨盆前面的穴口')));

const repaired = repairSupineBodyOrientation(source, badPrompt);
assert.deepEqual(supineBodyOrientationIssues(source, repaired), []);
assert.match(repaired, /膝盖正面留在胸口朝上的这一侧/u);
assert.match(repaired, /小腿从这侧膝头向下连到这只脚后跟/u);
assert.doesNotMatch(repaired, /朝向她自己的臀|朝向他自己的脚后跟|他的后背/u);
assert.match(repaired, /肉棒只连在这名男性自己的腹股沟上/u);
assert.match(repaired, /他的腹股沟对着她骨盆前面的穴口/u);
assert.doesNotMatch(repaired, /沿着两人胸口/u);
assert.match(repaired, /他看着她，眼睛留在她的眼睛上/u);
assert.match(repaired, /从两人脸的连线横看过去/u);
assert.doesNotMatch(repaired, /beside her hips|留在她髋的两侧/u);
assert.doesNotMatch(repaired, /直直挺立/u);
assert.doesNotMatch(repaired, /与相接处齐平/u);
assert.doesNotMatch(repaired, /俯向两人相接的骨盆/u);
assert.doesNotMatch(repaired, /画面中央是两人相接的骨盆处/u);
assert.equal(repairSupineBodyOrientation(source, repaired), repaired);
assert.match(repaired, /重量留在他自己的双膝上/u);
assert.match(repaired, /她骨盆这一高度/u);
assert.match(repaired, /脚后跟留在床面上/u);
assert.doesNotMatch(repaired, /他覆压而下/u);

const pressed = '他覆压而下，他的髋留在她两腿之间的空处，他的腹股沟对着她骨盆前面的穴口，他的胸口对着她的胸口。肉棒只连在这名男性自己的腹股沟上。';
const pressedFixed = repairSupineBodyOrientation(source, pressed);
assert.doesNotMatch(pressedFixed, /他覆压而下/u);
assert.match(pressedFixed, /重量留在他自己的双膝上/u);
assert.match(pressedFixed, /留在这个穴口的同一高度/u);

const pressedEn = 'He presses down with his hips in the space between her thighs, his groin toward the vaginal opening on the front of her pelvis, and his chest toward her chest.';
const pressedEnFixed = repairSupineBodyOrientation(source, pressedEn);
assert.doesNotMatch(pressedEnFixed, /presses down/u);
assert.match(pressedEnFixed, /His weight remains on his own knees/u);
assert.match(pressedEnFixed, /at the height of her pelvis/u);

const backCamera = '床侧偏后，略高于床面。中景。固定。中年大叔跪在她两腿之间，后背朝镜头，观众可见他的后背和髋部，水城雪风的脸在画面下方朝上。画面中央是两人相接处。中年大叔跪在她上方。';
const backFixed = repairSupineBodyOrientation(source, backCamera);
assert.doesNotMatch(backFixed, /后背朝镜头/u);
assert.doesNotMatch(backFixed, /画面下方/u);
assert.doesNotMatch(backFixed, /跪在她上方/u);
assert.doesNotMatch(backFixed, /床侧偏后/u);
assert.match(backFixed, /脸对着她的脸/u);
assert.match(backFixed, /从两人脸的连线横看过去/u);
assert.match(backFixed, /他的人留在她两腿之间/u);
assert.doesNotMatch(backFixed, /远离镜头|后背/u);

const backEn = 'From behind and to the side of the bed. His back toward the camera, his back and hips visible to the viewer, her face at the lower part of the frame. His tall body bears down.';
const backEnFixed = repairSupineBodyOrientation(source, backEn);
assert.doesNotMatch(backEnFixed, /back toward the camera/iu);
assert.doesNotMatch(backEnFixed, /lower part of the frame/iu);
assert.doesNotMatch(backEnFixed, /bears down/iu);
assert.match(backEnFixed, /looks across the line between their faces/iu);
assert.doesNotMatch(backEnFixed, /beside her hips|kneels beside her/iu);
assert.doesNotMatch(backEnFixed, /From behind|back toward the camera|buttock/iu);

const shipped = 'From behind and to one side of the bed, slightly above the bed surface. He presses over the open space between her thighs, his penis runs from his own groin along the axis where their chests face each other toward the vaginal opening. Her shins folded toward her own buttocks. His back toward the camera side. She lies on her back occupying the lower part of the frame.';
const shippedFixed = repairSupineBodyOrientation(source, shipped);
assert.doesNotMatch(shippedFixed, /From behind|presses over|toward her own buttocks|back toward the camera|lower part of the frame|along the axis where their chests/iu);
assert.match(shippedFixed, /looks across the line between their faces/iu);
assert.match(shippedFixed, /in the space between her thighs/iu);
assert.doesNotMatch(shippedFixed, /beside her hips|to the side of the bed|his face from the side/iu);
assert.equal(repairSupineBodyOrientation(source, shippedFixed), shippedFixed);

const seat = '两人连线的斜侧面。画面中央是床面，水城雪风仰躺、双腿分开占据画面下半，中年大叔覆在她上方，面朝画面下方。他的肉棒从自己腹股沟处沿两人胸口相对的轴线伸向她骨盆前侧的穴口。他保持覆压姿态。腰部猛然往前一沉。';
const seatFixed = repairSupineBodyOrientation(source, seat);
assert.doesNotMatch(seatFixed, /覆在她上方/u);
assert.doesNotMatch(seatFixed, /沿两人胸口/u);
assert.doesNotMatch(seatFixed, /占据画面下半/u);
assert.doesNotMatch(seatFixed, /面朝画面下方/u);
assert.doesNotMatch(seatFixed, /腰部猛然往前一沉/u);
assert.match(seatFixed, /小腹和臀离开她的小腹|和她的小腹分开/u);
assert.match(seatFixed, /重量留在他自己的双膝上/u);
assert.equal(repairSupineBodyOrientation(source, seatFixed), seatFixed);

const seatEn = 'Beside the bed, slightly behind and slightly above the bed surface. He is over her, his penis extends from his own groin along the axis of their facing chests toward the vaginal opening. Her parted legs occupying the lower half of the frame. At the center of the frame are the junction of their hips and her taut lower belly. His waist suddenly sinks forward.';
const seatEnFixed = repairSupineBodyOrientation(source, seatEn);
assert.doesNotMatch(seatEnFixed, /is over her/iu);
assert.doesNotMatch(seatEnFixed, /along the axis of their facing chests/iu);
assert.doesNotMatch(seatEnFixed, /slightly behind/iu);
assert.doesNotMatch(seatEnFixed, /lower half of the frame/iu);
assert.doesNotMatch(seatEnFixed, /taut lower belly/iu);
assert.doesNotMatch(seatEnFixed, /sinks forward/iu);
assert.match(seatEnFixed, /off her abdomen/iu);
assert.match(seatEnFixed, /weight on his own knees/iu);
assert.equal(repairSupineBodyOrientation(source, seatEnFixed), seatEnFixed);

const behind = repairSupineBodyOrientation(
  '他留在她身后，从后面进入。',
  '她跪伏，他在她身后。肉棒直直挺立。',
);
assert.equal(behind, '她跪伏，他在她身后。肉棒直直挺立。');

const flipSource = '翻身与后入\n把她从仰躺翻过去。她趴跪。他跪到她身后，髋留在她两腿之间。';
const flipPrompt = '她仰躺，他跪在她两腿之间，胸口对着她的胸口，脸对着她的脸。机位仍在她身后这一侧。肉棒连到她骨盆前面的穴口。The camera stays on the side behind her. His face remains toward her face.';
const flipFixed = repairSupineBodyOrientation(flipSource, flipPrompt);
assert.doesNotMatch(flipFixed, /这一侧|骨盆前面的穴口|on the side behind her|toward her face/u);
assert.match(flipFixed, /胸口朝她的背/u);
assert.match(flipFixed, /臀缝下端的穴口/u);
assert.match(flipFixed, /toward the back of her neck/u);
assert.equal(repairSupineBodyOrientation(flipSource, flipFixed), flipFixed);

const thrust = 'His hips stay between her thighs. Looking across the line between their faces from slightly above, toward the side of their torsos and backs. 他的髋留在她两腿之间。从两人脸的连线横看过去偏上，朝两人躯干与脊背一侧。';
const thrustFixed = repairSupineBodyOrientation(flipSource, thrust);
assert.doesNotMatch(thrustFixed, /between her thighs|髋留在她两腿之间|屁股正后方/iu);
const body = 'kneeling on the bed surface between her thighs, his obese back arched above her. His hips remaining between her thighs. 跪在她两腿之间，脊背弓在她上方。';
const bodyFixed = repairSupineBodyOrientation(flipSource, body);
assert.doesNotMatch(bodyFixed, /between her thighs|arched above her|两腿之间|弓在她上方/iu);
assert.match(bodyFixed, /along the line of her spine/iu);
assert.match(bodyFixed, /沿着她的脊柱/u);
assert.doesNotMatch(bodyFixed, /屁股正后方/u);
assert.equal(repairSupineBodyOrientation(flipSource, bodyFixed), bodyFixed);

assert.match(thrustFixed, /along the line of her spine/iu);
assert.match(thrustFixed, /沿着她的脊柱/u);
assert.doesNotMatch(thrustFixed, /屁股正后方/u);
assert.equal(repairSupineBodyOrientation(flipSource, thrustFixed), thrustFixed);
assert.doesNotMatch(repairSupineBodyOrientation(source, '她仰躺，膝头留在他的髋两侧。'), /臀缝下端/u);

const walking = '她沿走廊走向门口。';
assert.equal(repairSupineBodyOrientation('她走路。', walking), walking);

const betweenSource = `${source}原文写了从两腿之间看。`;
const betweenPrompt = '她仰躺，髋留在她两腿之间。与相接处齐平。肉棒直直挺立，抵在穴口。';
const betweenRepaired = repairSupineBodyOrientation(betweenSource, betweenPrompt);
assert.match(betweenRepaired, /与相接处齐平/u);
assert.doesNotMatch(betweenRepaired, /直直挺立/u);
assert.match(betweenRepaired, /膝盖正面留在胸口朝上的这一侧/u);
assert.deepEqual(supineBodyOrientationIssues(betweenSource, betweenRepaired), []);

const faceCamera = '她头部侧上方，略俯。近景。固定。';
assert.equal(repairSupineBodyOrientation(source, faceCamera, false), faceCamera);

const lateral = 'He kneels. Both knees remain on the bed beside her hips. To the side of the bed and slightly behind it. Her shins folded toward her own buttocks. His penis standing straight up from his groin.';
const lateralFixed = repairSupineBodyOrientation(source, lateral);
assert.doesNotMatch(lateralFixed, /beside her hips|to the side of the bed|toward her own buttocks|standing straight up/iu);
assert.match(lateralFixed, /between her thighs/iu);
assert.match(lateralFixed, /looks across the line between their faces/iu);
assert.equal(repairSupineBodyOrientation(source, lateralFixed), lateralFixed);

const lateralZh = '床侧偏后，略高于床面。他跪着，双膝留在她髋的两侧。小腿折向自己的臀。';
const lateralZhFixed = repairSupineBodyOrientation(source, lateralZh);
assert.doesNotMatch(lateralZhFixed, /床侧|留在她髋的两侧|折向自己的臀/u);
const crotch = '镜头床侧，从两人脸的连线横看过去。画面中央是两人交合的部位，相接处在画面下方中央。肉棒从腹股沟处挺立。The camera at the bedside, looking across the line between their faces. He is standing erect from his groin. The man over her. His hips suddenly sink forward.';
const crotchFixed = repairSupineBodyOrientation(source, crotch);
assert.doesNotMatch(crotchFixed, /床侧|画面中央是两人交合|相接处在画面下方|处挺立|at the bedside|standing erect|over her|sink forward/iu);
assert.match(crotchFixed, /两张脸留在画面中央/u);
assert.match(crotchFixed, /Both faces remain at the center of the frame/u);
assert.equal(repairSupineBodyOrientation(source, crotchFixed), crotchFixed);

assert.match(lateralZhFixed, /双膝留在她两腿之间/u);
assert.match(lateralZhFixed, /一膝在她左大腿内侧/u);
assert.doesNotMatch(lateralZhFixed, /大腿外侧/u);

const legacy = '前文。她的两条大腿从她自己的髋分向两侧，膝头留在他的髋两侧。膝只朝一个方向弯，小腿折向这条大腿的后侧，从这侧膝头连到这只脚。膝盖正面留在胸口朝上的这一侧，膝窝朝向床面。这只脚留在膝头远离她胸口的那一侧，脚底朝向这一侧。原文没有把这只脚抬离床面时，这只脚留在床面上。小腿留在他的臂弯里时，仍写这一句，这只脚仍留在膝头远离她胸口的那一侧。不再写脚朝她的脸、朝镜头或在空中摇晃。后文。';
const stripped = stripLegacyVideoQuotaRules(legacy);
assert.match(stripped, /脚后跟留在床面上/u);
assert.doesNotMatch(stripped, /朝向她自己的臀/u);
assert.doesNotMatch(stripped, /膝窝朝向床面/u);
assert.doesNotMatch(stripped, /小腿折向这条大腿的后侧/u);

assert.equal(H3_POSES.length, 39);
assert.equal(selectH3Pose('翻身与后入。她趴跪。')?.id, 'doggy');
assert.equal(selectH3Pose('她跨坐在他身上，面对他。')?.id, 'cowgirl');
assert.equal(selectH3Pose('她含着肉棒。')?.id, 'blowjob');
assert.equal(selectH3Pose('她仰躺，他在她两腿之间。')?.id, 'missionary');
const cowgirlFixed = repairSupineBodyOrientation('她跨坐在他身上，面对他。', '他跪在她两腿之间，髋留在她两腿之间。');
assert.match(cowgirlFixed, /跨在他髋上/u);
assert.doesNotMatch(cowgirlFixed, /跪在她两腿之间|髋留在她两腿之间/u);
assert.equal(repairSupineBodyOrientation('她跨坐在他身上，面对他。', cowgirlFixed), cowgirlFixed);

assert.equal(H3_COMBAT_MOVES.length, 54);
assert.equal(selectH3Combat('他开枪，枪口一亮。')?.id, 'gun');
assert.equal(selectH3Combat('他拉弓放箭。')?.id, 'bow_run');
assert.equal(selectH3Combat('两刃相磨，迸出火花。')?.id, 'hard_block');
assert.equal(selectH3Combat('她含着肉棒。'), null);
const fightFixed = repairSupineBodyOrientation('他挥刀硬接，两刃相磨。', '他跪在她两腿之间。');
assert.match(fightFixed, /两刃在两人之间相磨/u);
assert.doesNotMatch(fightFixed, /跪在她两腿之间/u);
