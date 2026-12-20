/**
 * Wings, tails, animal ears, horns, and claws stay rooted on the one
 * person who has them in the plot. Instructions for the writer.
 * Saved prompts and finished videos stay as they are.
 * The sentences after「写成」are the positive lines that enter the H3 body.
 */

export const APPENDAGE_ROOT_SENTENCE_EN = 'The wings remain rooted on the owner\'s back. The left wing and the right wing rest outside the other person. The other person\'s back remains that person\'s own clothes. A tail, animal ears, horns, or claws remain rooted on the named owner. The other person\'s head, back, and hands remain that person\'s own hair, clothes, and skin.';

export const APPENDAGE_ROOT_SENTENCE = '尾巴、兽耳、翅膀、角、爪长在剧情里拥有它们的那一个姓名身上。每一次写到这些部位，句子里都带上这个姓名，并写明根留在这个人的肩胛、头顶、额角或指端。合拢、裹住或挡住另一个人时，根仍留在拥有者身上，羽面、耳尖、角或爪的外侧搭在另一个人外面。另一个人的背、肩和头留着他自己的衣服、头发和皮肤。不写「羽翼从两侧」「被羽翼裹住的背」「羽翼在背景中」，也不把这些部位写进画面风格。两侧只指这一对的左翼和右翼，并紧挨拥有者的姓名。英文写成 ' + APPENDAGE_ROOT_SENTENCE_EN;

const WEAK_APPENDAGE_SENTENCE = '尾巴、兽耳、翅膀、角、爪只写在拥有它们的那个姓名的同一句里，不随目光带到下一个人';
const WEAK_APPENDAGE_SHORT = '尾巴、兽耳、翅膀、角、爪只留在拥有它们的姓名上。';
const WEAK_APPENDAGE_EN = 'A tail, animal ears, wings, horns, or claws remain on the named person who has them.';
const WEAK_IMAGE_APPENDAGE = '这些附肢只留在已绑定的那一个姓名身上。';
const IMAGE_APPENDAGE_SENTENCE = '这些附肢只留在已绑定的那一个姓名身上，根留在这个人的肩胛、头顶、额角或指端。另一个人的背、肩和头留着他自己的衣服、头发和皮肤。';

/** Live writing rules only. Legacy preset text stays byte-for-byte. */
export const applyAppendageRoot = (text: string): string => text
  .split(WEAK_APPENDAGE_SHORT).join(APPENDAGE_ROOT_SENTENCE)
  .split(WEAK_APPENDAGE_SENTENCE + '。').join(APPENDAGE_ROOT_SENTENCE)
  .split(WEAK_APPENDAGE_SENTENCE + '，').join(APPENDAGE_ROOT_SENTENCE)
  .split(WEAK_APPENDAGE_SENTENCE).join(APPENDAGE_ROOT_SENTENCE)
  .split(WEAK_APPENDAGE_EN).join(APPENDAGE_ROOT_SENTENCE_EN)
  .split(WEAK_IMAGE_APPENDAGE).join(IMAGE_APPENDAGE_SENTENCE);
