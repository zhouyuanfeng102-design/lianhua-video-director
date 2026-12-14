/** Weapon, unarmed, skill and chase placements for MiniMax H3.
 * One beat selects one entry. A fight does not use the intimate pose catalog.
 * Weapon entries come before spells, spells before punches, punches before chase.
 */

export interface H3CombatMove {
  id: string;
  alignZh: string;
  alignEn: string;
  test: RegExp;
}

const move = (id: string, test: RegExp, alignZh: string, alignEn: string): H3CombatMove => ({ id, test, alignZh, alignEn });

export const H3_COMBAT_MOVES: H3CombatMove[] = [
  move('gun', /开枪|枪口|扣动扳机|后坐力/u, '枪口亮一下，肩向后坐，弹道到已经写成的落点，落点是火花或一个孔', 'the muzzle flashes, the shoulder kicks back, and the shot ends at the written target in a spark or a hole'),
  move('bow_run', /边跑边.{0,6}(?:射|放箭)|拉弓|放箭|弩箭/u, '边跑边回身，箭从弓或弩飞到甲、盾或墙，打中处迸出火花', 'while running he turns and looses one arrow from the bow to the armor, shield or wall, and sparks burst at the hit'),
  move('bow_close', /贴身.{0,4}(?:射|箭)|再出一箭/u, '同一张弓、同一个方向再出一箭，箭飞到已经写成的落点', 'the same bow looses one more arrow in the same direction to the written target'),
  move('throwing_knife', /飞刀/u, '飞刀从手里飞到已经写成的落点', 'the throwing knife leaves the hand and reaches the written target'),
  move('weapon_break', /折断|断成两截|刃断/u, '刃断成两截，上半截翻着飞起，断柄落到地上', 'the blade snaps in two, the upper half spins into the air, and the broken hilt drops'),
  move('disarm', /缴械|兵器脱手|打飞.{0,6}(?:刀|剑|枪)/u, '这一下打在柄附近，兵器脱手飞出，插进远处的地面', 'the strike lands near the hilt, the weapon leaves the hand and sticks into the ground'),
  move('twin_catch', /双刀夹|交叉夹住|扇骨夹|叉夹/u, '两件兵器交叉夹住对方的刃，再合拢，再拽，对方的兵器离手', 'the two weapons cross, catch the other blade, snap shut and yank it from the hand'),
  move('whip_wrap', /鞭缠|链缠|绳镖|软兵器缠/u, '软兵器缠住长兵器中段，双脚蹬住再拽，对方离地，再借这一拽打回', 'the whip or chain wraps the shaft, a yank pulls the other fighter off the ground, and the return strike follows that yank'),
  move('spear_circle', /枪尾|圈压|长枪|长棍/u, '杆向外拨开，再向内压住手臂，枪尾顶向胸口，对方折身滑出', 'the shaft circles outward, presses the arm inward, then the butt strikes the chest and the other fighter slides back'),
  move('turning_thrust', /回身刺|回马枪|回身一刺/u, '先转身像要离开，再旋回来一刺，挑掉盔、冠或发带', 'he turns as if leaving, then spins back into one thrust that lifts off the helmet, crown or ribbon'),
  move('overhead_chop', /腾空下劈|从上劈|跃起.{0,6}劈/u, '跃起从上往下劈，对方架住，脚底的地面裂开', 'he leaps and chops downward, the other blade stops it, and the ground cracks under the feet'),
  move('blade_lock', /锁刀|两刃锁|角力/u, '两刃锁在两人中间，一段只有这一次', 'the two blades lock between them, once in this stretch'),
  move('blade_flurry', /连斩|横斩|上挑|旋斩/u, '横斩、上挑、旋斩各一下，每一刀打在对方兵器上，空中留下一道弧', 'a horizontal cut, an upward thrust and a spinning cut each land on the other weapon and leave one arc'),
  move('dodge_sweep', /后仰.{0,8}横扫|从横扫下面/u, '后仰从横扫下面过去，再站直', 'he bends back under the sweep and then stands straight'),
  move('hard_block', /硬接|两刃相磨|架住.{0,6}(?:刀|剑|刃)/u, '两刃在两人之间相磨，迸出火花，随即把对方震开', 'the two edges grind between them, sparks burst, and the attacker is thrown back'),
  move('climb_giant', /沿手臂跑|以小打大|跳上.{0,8}手臂/u, '人跳上巨物伸出的整条手臂，沿手臂跑向肩，贴着要害打', 'he leaps onto the whole outstretched arm, runs toward the shoulder and strikes the written weak point'),
  move('ally_weapon', /同伴挡|把同伴撑|棍的一头撑/u, '棍的一头撑住，同伴踩上另一头被送起', 'one end of the staff stays planted and the ally steps on the other end and is launched'),
  move('sheathe', /收刀|收剑|兵器回到/u, '这一下打完，兵器回到原来的手和原来的位置', 'the weapon returns to the same hand and the same place'),
  move('gather_light', /聚光|掌心.{0,6}光|杖尖.{0,6}光/u, '掌心或杖尖先聚出一团单色的光', 'one color of light gathers in the palm or at the staff tip'),
  move('arc_spell', /一道法术|月牙|弧形法术/u, '一道弧形的法术从杖尖飞向对方', 'one arc of spell light leaves the staff tip and flies toward the other fighter'),
  move('beam_lock', /能量对顶|两股能量|光束对拼/u, '两股不同颜色的能量在两人中间顶住', 'two different colors of energy lock between them'),
  move('light_wrap', /光纹缠|脚边光纹/u, '脚边光纹向上缠到身上，衣角先被气流掀起', 'light climbs from the feet to the body and the hem lifts first'),
  move('crack_shape', /按这一下的形状裂|斜斩留斜痕/u, '地面从接触点按这一下的形状裂开', 'the ground cracks from the contact in the same shape as the strike'),
  move('light_pillar', /光柱/u, '一道光柱落到已经写成的那一块地', 'one pillar of light lands on the written patch of ground'),
  move('sword_qi', /剑气/u, '一道剑气近处亮、远处暗，芯在中间，碎屑沿边飞开', 'the sword light is bright near the blade and fades farther out, with a bright core and chips along the edge'),
  move('light_on_weapon', /光只在兵器|刃上的光/u, '光留在这一件兵器上', 'the light stays on that one weapon'),
  move('one_effect', /一个大特效|只放一个特效/u, '这一镜只有一个大特效', 'this shot has one large effect'),
  move('two_colors', /两边颜色|阵营颜色/u, '两边的颜色不同，整段不变', 'each side keeps its own color through the shot'),
  move('transform', /变身/u, '变化从眼睛、纹路或甲的一处开始，再到全身，最后睁眼', 'the change starts at the eyes, a marking or one piece of armor, then reaches the whole body, and the eyes open last'),
  move('withdraw_palm', /收掌/u, '掌收回，人停在这一拍的落点', 'the palm returns and the fighter stays at the place this beat already reached'),
  move('combo', /拳脚连打|直拳|勾拳|摆拳/u, '右直拳打向下颌，对方用前臂挡开，随即勾拳打向肋，下一拳在对方还没站直时发出', 'a straight punch goes to the jaw, the forearm deflects it, a hook goes to the ribs, and the next punch starts before the other fighter stands straight'),
  move('parry_in', /拨挡|挡开再进/u, '掌把直拳拨开，人踏进怀里，肘打向肋', 'an open palm slaps the straight punch aside, he steps inside and drives an elbow to the ribs'),
  move('wrist_twist', /抓腕|拧手腕/u, '接住出拳的手腕，向外拧，再拉进一记膝', 'he catches the wrist mid-punch, twists it outward and pulls the other fighter into a knee'),
  move('forearm_clash', /前臂对砸|前臂相撞/u, '两条前臂撞在一起，两人都滑退一步', 'their forearms smash together and both slide back one step'),
  move('headbutt', /头槌/u, '额撞向对方的额，两人都退开', 'his forehead hits the other forehead and both reel back'),
  move('elbow', /肘击/u, '肘打进对方的肋', 'the elbow drives into the ribs'),
  move('palm_strike', /掌底|掌推下颌/u, '掌底推向上面的下颌，头向后仰', 'the heel of the palm drives up under the chin and the head snaps back'),
  move('knee_strike', /膝撞/u, '把对方拉近，膝顶进腹部，对方折身', 'he pulls the other fighter in and drives a knee into the stomach, and the body folds'),
  move('backfist', /转身背拳|背拳/u, '转过一圈，背拳打过下颌，头偏向一侧', 'he spins and the backfist crosses the jaw, and the head snaps sideways'),
  move('feint', /声东击西|假动作/u, '高处虚晃一拳，对方抬手，拳落到空出的腹部', 'a high feint lifts the guard, then the punch lands in the open stomach'),
  move('slip', /擦拳|头闪开/u, '头偏开一寸，拳擦过脸颊，头发被风带起', 'the head slips aside and the fist only grazes the cheek'),
  move('cross_counter', /同时打中|对打同时/u, '两拳同时打中，两张脸都偏向一侧，两人都滑退', 'both fists land at the same time, both faces snap sideways, and both slide back'),
  move('break_guard', /打穿格挡|破防/u, '拳打在交叉的前臂上，两条臂被砸开', 'the punch hits the crossed arms and blasts them apart'),
  move('catch_fist', /接住.{0,4}拳/u, '空手接住挥到一半的拳，尘土在身后炸开，再拧臂反击', 'the bare hand catches the fist mid-swing, dust blasts behind them, and the arm is twisted into a counter'),
  move('throw_body', /擒拿|甩摔|摔出去/u, '抓住手臂抡一圈，摔向地面，地面砸出一个坑', 'he grabs the arm, swings a full circle and hurls the other fighter into the ground'),
  move('sweep_launch', /扫腿|挑起来/u, '扫倒支撑的腿，再用挑踢送进空中', 'he sweeps the legs out and a rising kick launches the other fighter upward'),
  move('choke', /锁喉|抓住领口/u, '抓住领口压在墙上，膝一下一下顶进身体', 'he pins the other fighter to the wall by the collar and drives knees into the body'),
  move('fist_clash', /对拳互抵|两拳相撞/u, '两拳正面对上，冲击沿地面扩成一圈', 'the fists meet head-on and a ring of shock spreads along the ground'),
  move('ground', /压在地上|地面缠斗/u, '把对方压在地上打，对方翻开滚到一侧', 'he pins the other fighter and strikes, and the other fighter twists free and rolls aside'),
  move('air_juggle', /打进空中|空中连打/u, '把对方踢进空中，追上再打下来', 'he kicks the other fighter into the air, follows and strikes him back down'),
  move('charge', /同时冲向|对冲/u, '两人同时朝对方冲出', 'both burst toward each other at the same moment'),
  move('chase', /追逐|追着跑/u, '一方往已经写成的方向跑，追的人留在已经写成的那一侧', 'one runs in the written direction and the pursuer stays on the written side'),
  move('terrain', /拔起石柱|借着墙|踢向墙/u, '拔起场景里的石柱当兵器挥出，对方一拳把石柱打碎', 'he rips up a stone pillar and swings it, and one punch shatters it'),
  move('aerial', /空中追|踢到天上/u, '把对方踢到天上，再追上去打下来', 'he kicks the other fighter into the sky and chases him back down'),
];

export const selectH3Combat = (source: string): H3CombatMove | null => {
  const text = String(source || '');
  return H3_COMBAT_MOVES.find((item) => item.test.test(text)) || null;
};

export const H3_COMBAT_CATALOG_RULE = `这一拍是兵器、拳脚、射击、追逐或法术时，只选下面一条，不选亲密接触那一套。枪先于弓，弓先于刀，刀先于拳，法术不和兵器硬接写在同一句。手握住柄。刃停在接触点。一镜一个大特效。${H3_COMBAT_MOVES.map((item) => `${item.id}：${item.alignZh}。英文写成 ${item.alignEn}`).join('。')}。`;

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
const INTIMATE_LEAK = /髋留在她两腿之间|跪在(?:她|[\u4e00-\u9fff]{1,12})两腿之间|屁股正后方|他在她身后跪直，髋沿着她的脊柱前后送/gu;

export const applyH3CombatPlacement = (source: string, prompt: string): string => {
  const selected = selectH3Combat(source);
  if (!selected) return String(prompt || '');
  let text = String(prompt || '').replace(INTIMATE_LEAK, selected.alignZh);
  const repeat = new RegExp(`${escapeRegExp(selected.alignZh)}(?:，${escapeRegExp(selected.alignZh)})+`, 'gu');
  return text.replace(repeat, selected.alignZh);
};
