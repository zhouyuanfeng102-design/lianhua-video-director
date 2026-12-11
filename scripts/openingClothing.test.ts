import assert from 'node:assert/strict';
import {
  anchorWithoutWornClothes,
  appearanceWithoutWornClothes,
  continuityLockForOpeningClothing,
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

const cast = ['林航', '苏宁', '周岚'];
const oral = openingClothingFromPriorStory(
  '林航跪在苏宁两腿之间，舌头舔过她的阴部。',
  cast,
);
assert.deepEqual(oral.map((item) => item.name).sort(), ['林航', '苏宁']);

const titled = openingClothingFromPriorStory('舔阴', ['林航', '苏宁']);
assert.deepEqual(titled.map((item) => item.name).sort(), ['林航', '苏宁']);

const bystander = openingClothingFromPriorStory(
  '周岚在门外等候。\n林航跪在苏宁两腿之间，舌头舔过她的阴部。',
  cast,
);
assert.deepEqual(bystander.map((item) => item.name).sort(), ['林航', '苏宁']);

const fromThisSegment = openingClothingFromPriorStory(
  '两人还在旅店门口说话。',
  cast,
  '林航把脸从苏宁的下身抬起，下巴带着湿亮水痕。',
);
assert.deepEqual(fromThisSegment.map((item) => item.name).sort(), ['林航', '苏宁']);

const undressingNow = openingClothingFromPriorStory(
  '林航和苏宁站在房里。',
  cast,
  '苏宁脱掉外袍。林航看着她。',
);
assert.deepEqual(undressingNow, []);

const throughCloth = openingClothingFromPriorStory('林航隔着裙子舔苏宁。', cast);
assert.deepEqual(throughCloth, []);

const kiss = openingClothingFromPriorStory('林航亲吻苏宁。', cast);
assert.deepEqual(kiss, []);

const notUndressed = openingClothingFromPriorStory(
  '两人都没脱衣服。林航把脸贴在苏宁两腿之间。',
  cast,
);
assert.deepEqual(notUndressed, []);

const oneStillDressed = openingClothingFromPriorStory(
  '林航仍穿着斗篷，舌头舔过苏宁的阴部。',
  cast,
);
assert.deepEqual(oneStillDressed.map((item) => item.name), ['苏宁']);

const undressedLater = openingClothingFromPriorStory(
  '苏宁还没脱。苏宁后来脱了个精光。',
  cast,
);
assert.deepEqual(undressedLater.map((item) => item.name), ['苏宁']);

const dressedAgain = openingClothingFromPriorStory(
  '林航舔过苏宁的阴部。苏宁穿上短裙。',
  cast,
);
assert.deepEqual(dressedAgain.map((item) => item.name), ['林航']);

assert.equal(
  appearanceWithoutWornClothes('男性，十八岁，肤色偏白，棕色短发蓬松，青绿色眼睛，穿深绿色金边高领斗篷，内为白色长袖衬衣配黑色交叉系带，棕色皮带与中筒翻口皮靴'),
  '男性，十八岁，肤色偏白，棕色短发蓬松，青绿色眼睛',
);

console.log('opening clothing tests passed');
