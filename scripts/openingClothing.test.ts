import assert from 'node:assert/strict';
import {
  anchorWithoutWornClothes,
  appearanceWithoutWornClothes,
  continuityLockForOpeningClothing,
  openingClothingFacts,
  openingClothingFromPriorStory,
  priorSegmentStoryText,
} from '../src/continuity';

const prior = [
  '冷艳师傅立于长案旁，沐白垂手站在一侧。',
  '沐白彻底赤裸着站在床边。冷艳师傅将身上那件轻薄的修仙服装从肩头褪下，顺着手臂和腰臀脱了个精光。',
  '冷艳师傅仰躺回床褥上，赤裸的身体完全展露。沐白俯下身跪上床榻。',
].join('\n');

const openings = openingClothingFromPriorStory(prior, ['沐白', '冷艳师傅', '道侣模拟器系统']);
assert.deepEqual(openings.map((item) => item.name).sort(), ['冷艳师傅', '沐白']);
assert.equal(openings.every((item) => item.opening === '全身赤裸'), true);

const stillDressed = openingClothingFromPriorStory('沐白身着弟子服站在药房。冷艳师傅走进来。', ['沐白', '冷艳师傅']);
assert.deepEqual(stillDressed, []);

const redressed = openingClothingFromPriorStory(`${prior}\n沐白穿上外袍。`, ['沐白', '冷艳师傅']);
assert.deepEqual(redressed.map((item) => item.name), ['冷艳师傅']);

assert.equal(
  anchorWithoutWornClothes('人族青年男性，着清云宗弟子服外袍里衣与长裤，神态沉稳'),
  '人族青年男性，神态沉稳',
);

const lock = continuityLockForOpeningClothing(
  '固定人物：沐白：默认衣橱/身份服装基底：清云宗弟子服（包含外袍、里衣、裤子及腰间裤带），着清云宗弟子服外袍里衣与长裤，禁止改为女性，不得无故改变弟子服制式；冷艳师傅：身着刺绣豪华修仙服装。\n同一镜头组中的人物身份、默认衣橱/身份服装基底、长期装备/辨识物、空间轴线和主光源保持连续。',
  openings,
  [
    { name: '沐白', outfit: '清云宗弟子服（包含外袍、里衣、裤子及腰间裤带）', anchor: '着清云宗弟子服外袍里衣与长裤，神态沉稳', negativeContinuity: '不得无故改变弟子服制式' },
    { name: '冷艳师傅', outfit: '豪华修仙服装', anchor: '身着刺绣豪华修仙服装' },
  ],
);
assert.match(lock, /沐白全身赤裸/);
assert.match(lock, /冷艳师傅全身赤裸/);
assert.doesNotMatch(lock, /默认衣橱\/身份服装基底/);
assert.doesNotMatch(lock, /清云宗弟子服/);
assert.doesNotMatch(lock, /身着刺绣/);
assert.doesNotMatch(lock, /弟子服制式/);

assert.equal(priorSegmentStoryText([
  { index: 7, entryState: '两人贴近', content: '撕破外袍' },
  { index: 8, entryState: '沐白赤裸站立', content: '仰躺' },
], 8), '两人贴近\n撕破外袍');

const cast = ['佐藤和真', '达克妮斯', '惠惠'];
const oral = openingClothingFromPriorStory(
  '佐藤和真跪在达克妮斯两腿之间，舌头舔过她的阴部。',
  cast,
);
assert.deepEqual(oral.map((item) => item.name).sort(), ['佐藤和真', '达克妮斯']);

const titled = openingClothingFromPriorStory('舔阴', ['佐藤和真', '达克妮斯']);
assert.deepEqual(titled.map((item) => item.name).sort(), ['佐藤和真', '达克妮斯']);

const bystander = openingClothingFromPriorStory(
  '惠惠在门外等候。\n佐藤和真跪在达克妮斯两腿之间，舌头舔过她的阴部。',
  cast,
);
assert.deepEqual(bystander.map((item) => item.name).sort(), ['佐藤和真', '达克妮斯']);

const fromThisSegment = openingClothingFromPriorStory(
  '两人还在旅店门口说话。',
  cast,
  '佐藤和真把脸从达克妮斯的下身抬起，下巴带着湿亮水痕。',
);
assert.deepEqual(fromThisSegment.map((item) => item.name).sort(), ['佐藤和真', '达克妮斯']);

const undressingNow = openingClothingFromPriorStory(
  '佐藤和真和达克妮斯站在房里。',
  cast,
  '达克妮斯脱掉外袍。佐藤和真看着她。',
);
assert.deepEqual(undressingNow, []);

const throughCloth = openingClothingFromPriorStory('佐藤和真隔着裙子舔达克妮斯。', cast);
assert.deepEqual(throughCloth, []);

const kiss = openingClothingFromPriorStory('佐藤和真亲吻达克妮斯。', cast);
assert.deepEqual(kiss, []);

const notUndressed = openingClothingFromPriorStory(
  '两人都没脱衣服。佐藤和真把脸贴在达克妮斯两腿之间。',
  cast,
);
assert.deepEqual(notUndressed, []);

const oneStillDressed = openingClothingFromPriorStory(
  '佐藤和真仍穿着斗篷，舌头舔过达克妮斯的阴部。',
  cast,
);
assert.deepEqual(oneStillDressed.map((item) => item.name), ['达克妮斯']);

const undressedLater = openingClothingFromPriorStory(
  '达克妮斯还没脱。达克妮斯后来脱了个精光。',
  cast,
);
assert.deepEqual(undressedLater.map((item) => item.name), ['达克妮斯']);

const dressedAgain = openingClothingFromPriorStory(
  '佐藤和真舔过达克妮斯的阴部。达克妮斯穿上短裙。',
  cast,
);
assert.deepEqual(dressedAgain.map((item) => item.name), ['佐藤和真']);

assert.equal(
  appearanceWithoutWornClothes('男性，十八岁，肤色偏白，棕色短发蓬松，青绿色眼睛，穿深绿色金边高领斗篷，内为白色长袖衬衣配黑色交叉系带，棕色皮带与中筒翻口皮靴'),
  '男性，十八岁，肤色偏白，棕色短发蓬松，青绿色眼睛',
);

const combat = '高叉紧身连体战斗服';
const velvet = '深墨绿色丝绒长外套';
const people = [
  { name: '水城雪风', outfit: combat },
  { name: '中年大叔', outfit: velvet },
];
const previousNude = [
  '人物身份: 水城雪风：18岁青年女性，全身赤裸，双膝落在床沿上。',
  '人物身份: 中年大叔：约45岁中年男性，全身赤裸，站在床沿外。',
].join('\n');
const cellOral = '中年大叔双腿发力前后摆动腰肢。水城雪风的嘴唇沿着这根肉棒移到中年大叔的腹股沟再退回。';
const continued = openingClothingFacts({
  people, currentStory: cellOral, previousPrompt: previousNude,
});
assert.deepEqual(continued.map((item) => item.phrase), ['全身赤裸', '全身赤裸']);
assert.equal(continued.every((item) => !item.line.includes(combat) && !item.line.includes(velvet)), true);

const morning = openingClothingFacts({
  people,
  currentStory: '次日清晨，水城雪风穿着一身凌乱残破的衣裳，依偎在中年大叔怀里。',
  previousPrompt: previousNude,
});
const snow = morning.find((item) => item.name === '水城雪风');
assert.equal(snow?.wearing, 'dossier');
assert.match(snow?.phrase || '', /^正穿着高叉紧身连体战斗服/);
assert.match(snow?.phrase || '', /这套已经凌乱残破/);
assert.equal(snow?.phrase?.includes('一身凌乱残破的衣裳'), false);
assert.equal(morning.find((item) => item.name === '中年大叔')?.wearing, 'dossier');
assert.match(morning.find((item) => item.name === '中年大叔')?.line || '', /正穿着/);

const tornPrompt = '人物身份: 水城雪风：成年女性，穿着一身凌乱残破的衣裳，站在大门前。';
const talk = '水城雪风把脸贴在中年大叔的短袖上。主人好坏。雪风现在才不是什么对魔忍。';
const held = openingClothingFacts({
  people, currentStory: talk, previousPrompt: tornPrompt,
});
assert.equal(held.find((item) => item.name === '水城雪风')?.wearing, 'dossier');
assert.match(held.find((item) => item.name === '水城雪风')?.phrase || '', /正穿着高叉紧身连体战斗服/);
assert.match(held.find((item) => item.name === '水城雪风')?.phrase || '', /这套已经凌乱残破/);
assert.equal(held.find((item) => item.name === '水城雪风')?.line.includes('全身赤裸'), false);

const changed = openingClothingFacts({
  people: [{ name: '水城雪风', outfit: combat }],
  currentStory: '水城雪风穿着白色病号服站在门内。',
});
assert.equal(changed[0]?.wearing, 'story');
assert.match(changed[0]?.phrase || '', /病号服/);
assert.equal(changed[0]?.phrase?.includes(combat), false);

const dressed = openingClothingFacts({
  people: [{ name: '沐白', outfit: '清云宗弟子服' }],
  currentStory: '沐白站在药房门口。',
});
assert.equal(dressed[0]?.phrase, '正穿着清云宗弟子服');

console.log('opening clothing tests passed');
