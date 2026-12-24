

import { CONNECTED_PRESENCE_RULE, MOUNTED_PART_MOTION_RULE } from './novelActionDirection';

/** Exact previous request blocks; compatibility only, never composed into current rules. */
export const LEGACY_VIDEO_INTERACTION_DIRECTION_RULE_V2_5_1 = "逐镜先写实际交互双方，再写摄影机观察：用稳定姓名说明谁向谁进攻、谁沿谁的退避路径追击、谁看向哪位对手或其来袭武器、谁在对哪位听者说话。进攻者的躯干与发力方向围绕具名对手及当前攻击落点组织，防守者的视线与身体回应当前来袭；沉默者照剧情观察、挡闪或行动。头部、身体、眼神与武器可以因侧身、旋转或回头合理不同，不要求全部同向，但必须沿同一事件解释，不能让动作主体正对镜头挥舞而真正受攻者无因落在其背后。\n\n把人物之间的动作方向和摄影机的视向分开落实。人物持续面对或追随实际对手，摄影机从这条具名交互轴的已有一侧观察并随实际动作移动；允许侧脸、背影、遮挡或画外对手。写出当前机位下双方谁在前后或哪一画面侧、攻击如何穿过双方之间的空间，而不是只写“向前冲、镜头跟拍、轴线一致”。目标在画外时保留其具名世界位置和画外方向，不把摄影机、观众、门或墙当作动作终点。\n\n推近、跟随和反打只改变观察，不要求演员转向镜头、追随镜头转头或把对手搬入身后。身份图只锁身份与外观，人物朝观众的静态姿势不成为当镜指令；讲话也不要求为口型转到正面。原文明确的对观众讲话、真实回头或对手主观视点仍保留，并写明摄影机与被注视对象的关系，不把“不看镜头”变成所有场景的机械禁令。\n\n关键攻击镜头具体写出头部与视线的具名落点、胸部和髋部相对对手的正面/侧向关系、发力肢体与受力物在哪一侧；仅写“看向对手”不能代替身体朝向。踢向目标时，起脚前建立对目标的观察及可执行的身体姿态，接触近处物体所需的短暂低头照真实动作表达，随后沿物体路径关注对方回应，不改成面向观众而背向目标后踢。前踢、侧踢、后踢或旋转踢按原文已有招式及当前获准展开分别表达，后踢/背身须来自该事件，不能因正面构图自动产生；转身或改变攻击侧须写出当前动作过程，不能在切镜后偷偷重置。允许角色按攻防侧身、回头和使用原设能力，不强令头、胸、髋、武器始终同向；未知细节只在获准规划或中文新稿中安排，已有稿及翻译仅保真。";
export const LEGACY_VIDEO_PHYSICAL_DISTANCE_RULE_V2_5_1 = "同一场景沿用当前原文、关联场地、确认进入/退出状态和真实参考职责建立的可通行布局。明确当前路段、固定地标、双方站位与武器可及关系；高柱、远景或身份图不能推定精确米数或更大的战斗区域。原文给出距离、狭窄程度、步数或作用范围时按依据落实；未知布局只在获准规划或中文新稿中安排一种持续自洽的相对尺度，不逐镜造新坐标、米数和场地。\n\n每镜的space/action/result或对应自然正文写明双方进入关系、真实移动接近、接触或落空及各自退出关系。追击与退避属于同一相对运动：对手继续后退时进攻者沿其实际路线追上，只有真实进入武器够及范围后才发生近身挡击；不能一镜分离很远、下一镜省略移动直接贴身相撞。原文中的倒飞、滑退、旋转、被挡回弹继续跨镜，不为镜头方便无故让某人站定、落地或停等另一人。已确认原稿没有写的移动，只能在获准中文新稿补足，不能由翻译或参考更新重排。\n\n下一镜从前镜双方末态继续：所在路段、前后关系、身体朝向、视线目标、运动阶段、握持与支撑、真实间距及武器位置中与下一动作有关的状态保持。景别、裁切、焦距、推拉、反打与切镜改变画面观感，不改变真实间距或让人物无因移到对手身后；位置变化来自本段已有行进、转身、受力或原剧情明确的瞬移与转场。镜头边界、时间和镜数按当前权限保持，不把这些写作要求变成本地几何效验、门禁或重试。\n\n双方的相对位移必须由各自真实动作实现：用退步/换步、蹬地起跳与腾空、受力倒飞、脚部接地滑退或原设悬浮等准确方式表达当前事件，不用一个“高速后退”省略支撑与身体姿态。前后镜继承当前阶段及空中或接地状态，仍在空中不无因落地，已落地就以实际支撑接下一步或招架；不把后跃换成贴地滑行，不把被击退变成主动跑开。被投掷物与人物的关系同时保持实体路径和回应先后：避让后从其身体哪侧/上方通过、前后遮挡怎样接续及原有终点应进入现有正文，不用含混“穿过人物”替代擦身或落空，也不把画面投影重叠误写成穿透身体。仅按本次获准新稿展开必要细节，不添加原剧情未成立的落地、碰撞或能力；已确认稿的原有移动方式、阶段、路径与结果保持。";
export const LEGACY_VIDEO_INTERACTION_TRANSLATION_RULE_V2_5_1 = "翻译及本轮翻译修复只保真已确认中文每镜的具名双方、身体与视线关系、进攻目标和轨迹、同步追击/退避、实际接近、可及的接触或落空、各自回应与退出关系，以及摄影机相对交互轴的位置和画内/画外投影。中文已经写出的阶段速度、身体和兵刃末态、场地尺度与真实间距逐项保持，切镜不成为人物重摆。\n\n区分 camera follows the fighters 与 fighters turn to follow the camera，faces the named opponent 与 faces the camera；保留具体姓名，不能以forward、the corridor、background figure或camera泛化具名对手。景别变近、镜头推拉或切换机位不译成人物接近、退后或改变场地。只有中文已成立的主观视点、直视镜头或真实转身才保留相应关系，不自行添加米数、步法、攻击落点、机位或动作阶段。\n\n保留每句原话、真实说话人、听者、原语种，以及沉默时的注意与行动；内心判断、观察和格式说明不变成发话。原对白全文原字保持，不在英译或格式修复重新区分小说译注，不补新剧情、表演、空间、台词、声音或时间；保持当前输出格式、参考标签和确认边界。\n\n逐项保真中文已写的头部/视线、胸部/髋部朝向、支撑与发力侧、具体踢法、物体在身体哪侧、实体飞行高度和擦身/遮挡后的路径及终点；身体面向具名目标不能因摄影机观察正脸而译成背向对手，front/side kick不变成back kick，passes beside/above不变成passes through the body。退步、后跃、倒飞、滑退和悬浮分别保留，起跳/腾空/落地支撑与同步招架、速度变化和事件先后不简化成全程贴地移动或一切同时发生；镜头对身体与交点的可见范围保持。以上只保真已确认中文，不给缺失的身体角度、接触、阶段、路径或结局补写新事实。";
export const LEGACY_VIDEO_INTERACTION_RULES_V2_5_1 = [
  LEGACY_VIDEO_INTERACTION_DIRECTION_RULE_V2_5_1, LEGACY_VIDEO_PHYSICAL_DISTANCE_RULE_V2_5_1,
].join('\n\n');

/** Shared directing facts, independent of H3/Seedance serialization.
 * These instructions are consumed inside the existing model request. They
 * neither inspect output prose nor reject, rewrite or re-run saved work. */
export const STORY_MOVEMENT_RELATION_RULE = '剧情整理先保留行动关系，再作概括：谁追赶谁、谁主动逼近、谁后退或倒飞、谁闪避、谁拦截以及沿哪条已有路径继续，必须随对应事件保留。被追者的后退与追赶者的推进是同一段相对运动，不能只留下攻击招式，把移动中的被追者写成原地守住中央，或把追赶者改成被击退者；若剧情随后改变攻防和方向，按实际变化承接。对手暂时在画外、代词省略、动作从另一人的观察写出，都不改变已确定的具名行动者和对象。连续动作的起点、回应、真实位移与结束状态进入本段摘要及现有事件/镜头字段，不因精简摘要丢掉退避、追赶、距离变化或所在路段；不以当前镜头焦点、人物档案或参考图静态站位代替这些事件。';

export const STORY_SPOKEN_CONTENT_RULE = '在原剧情理解和本次获准新稿生成阶段，先按上下文区分真实发话、作者叙述、内心判断、动作效果和引用资料。引号、尖括号、括号或英文出现本身不是发声证据；例如“<地母神之力>[Power of Gaia]”可能是技能标记和译注，只有上下文明确人物喊出时才作为对应语种的发话。引号内、明确标注的逐字原话和同等明确的原句必须逐字保留原字、原语言、唯一说话人和顺序。凡是已经成立的词语发话事件，最终正文必须写出完整、可朗读的句子，不能只写“低声应门”“人物发声”“声音从门后传来”“回应声”等泛化提示。若原文写明某人说、道、问、答、笑说、一路说着、低声说、讲、讲解、继续讲、边写边讲或边做边讲，并给出明确话题、对象、回应目的或信息但没有逐字原句，这是转述：在获准生成、扩写或画面转化阶段，由该说话人仅依据同一事件事实、称谓、对象和语气整理成最短自然完整句；例如门外有人敲门且门内人物应门时写“进来。”，不能把“应门”本身放进dialogue，也不能增加数字、结论、人物、动机或新情节。低声、隔门、画外、从门后传来等属于delivery或channel，必须与text分开。只有原文明确的笑、哭、咳、喘等非词汇人声才记录为非对白vocal，不伪造词语；不能把它们或纯位置说明送入对白文本。听者只倾听、反应或行动，不能把反应补成发言；画外、通信、旁白和心声保持各自声源。用户当前编辑正文和明确对白要求优先，不能拿旧原文恢复已删台词。翻译、参考更新、衔接和纯格式修复只保真已确认的对白，不重新判断或补词，也不用本地正则或关键词筛掉小说内容。';

/** A narrated speech cue supplies a topic or communicative intent. It must
 * become a complete spoken sentence before it reaches dialogue/<d>; delivery
 * and channel remain outside the spoken text. */
export const SPOKEN_CUE_CONTENT_RULE = '发声动词后紧接的明确话题、对象、回应目的或信息是原剧情已经成立的发话事件，最终dialogue必须是该说话人依据同一事实整理的最短自然完整句。比如“宋玉一路说着后山几处灵田今年的收成”应写成宋玉口中可直接念出的一句，像“低声应门”写成“进来。”一样，不能把话题摘要原样塞进dialogue/<d>，也不能增加原文没有的数字、结论或新事实。讲、讲解、继续讲、边写边讲、边做边讲与一路说着相同：说话人和话题已经在原文里时，由你写成这个人说出口的一句完整话，放进dialogue和<d>。讲到第三题就只说到这一题，不另编算式、数字或情节，也不把“讲着题”三个字本身放进台词。同时发生的取物、拧开写在动作里。听的人这一拍倾听。这一拍的说话人记为speech。门内人物“低声应门”在上下文明确是回应敲门时，应写成“进来。”或原文已经确定的对应句；“低声”“隔门”“声音从门后传来”只写在delivery/channel中。引号内或明确逐字原话仍逐字保留。纯笑、哭、咳、喘等非词汇人声，以及没有词语或沟通目的的声音位置说明，不创建可朗读台词；瓶口气泡的一声“嘶”留在音效。不得把“人物发声”“回应声”“声音从门后传来”作为dialogue内容。取物、拧开、写字留在动作里，动作里不再写讲着题或低声讲。完整台词只放在dialogue和<d>里一次；明确听者只倾听、反应或行动，不能代说。';

export const LEGACY_VIDEO_INTERACTION_DIRECTION_RULE_V1_8_1 = '先确定当前事件的具名施事者、动作对象和注意目标，再决定摄影机如何观察他们。追赶/攻击写清谁冲向谁或谁追随谁的退避路径；说话写清向谁说，观察写清正在关注哪位人物、其武器或有剧情依据的环境目标，不把“向前”“画面纵深”或摄影机自动当作交互终点。战斗中人物按攻防关注对手与来袭动作；交谈者面对实际听者，沉默者依事件继续观察、防守、躲闪或行动。分别表达身体朝向、头部转角、视线落点与武器朝向，它们可因侧身回避、回头观察或攻击准备合理不同，不要求全部同向，也不为展示两张正脸强扭头颈。摄影机跟随已经发生的动作与人物关系，可从运动轴的侧面、侧后方、背后或目标一侧观察；跟拍/推近/反打只改变观察位置，不指挥演员转身面向镜头，不让他们一直跟着摄影机转头、对观众说话或改换攻击目标。允许自然侧脸、背影、遮挡和画外对手，身份图只锁人物身份，不继承参考图面向观众的视线或站姿。摄影机位于被注视者的主观视点、原剧情直视镜头/向观众讲话或人物真实回头时，照原意保留并交代对应关系，不把“不看镜头”变成所有场景的机械禁令。';

export const LEGACY_VIDEO_PHYSICAL_DISTANCE_RULE_V1_8_1 = '先依据当前已采用剧情、关联地点描述、已确认进入/退出状态与实际提供且对应职责的场景参考，理解同一场景可供人物行动的区域、门廊/走廊连接、遮挡物及双方的初始相对距离。高大顶棚或远处柱列不等于脚下可走区域宽阔；身份图和没有可靠比例尺的场景图不能提供精确米数。原文给出距离、狭窄/宽阔、步数或武器作用范围时按依据落实；未知布局只在获准规划/新稿内安排一种自洽且可持续的调度，不能冒称来自原文/未见图片，也不逐镜编造不同米数。每镜在现有space/action/result或自然语言正文交代必要的“进入距离与站位 → 实际推进/后退/闪避或受力位移 → 退出距离与站位”，下一镜继承上镜的结束关系；近身武器接触须让双方处于该武器与姿态可及的范围，投掷/远程袭击则保持有依据的路径与目标。追赶者前进多少、被追者退避多少共同决定间距，不把对方后退遗漏成距离瞬间缩小；可用接触距离、一步外、同一门廊两侧等明确关系，不为每镜强加坐标或数字。景别、裁切、焦距、推拉与切镜改变画面观感，不改变人物真实距离或场地大小；没有本段实际走位、受力、原剧情瞬移或明确转场，就不重置双方远近、让人物换路段或移到对方身后。已确认镜数、顺序与时间边界继续按当前任务权限保留；翻译/已有稿修复只保留已确定关系，不借此重新布置场景。';

export const LEGACY_VIDEO_INTERACTION_RULES_V1_8_1 = [LEGACY_VIDEO_INTERACTION_DIRECTION_RULE_V1_8_1,
  LEGACY_VIDEO_PHYSICAL_DISTANCE_RULE_V1_8_1].join('\n\n');

export const LEGACY_VIDEO_INTERACTION_TRANSLATION_RULE_V1_8_1 = '翻译和本轮翻译修复只保真已确认中文中的交互关系：具名行动者与对象、追赶/退避的各自方向、身体朝向、头部与视线实际落点、画内/画外对手、摄影机相对运动轴的观察位置，以及场地尺度、进入距离→实际位移→退出距离和可及的接触关系。区分 camera follows the fighters 与 fighters turn to follow the camera，face the opponent 与 face the camera；只有中文已成立的主观视点或直视镜头关系才保留向镜头视线。近景、切镜或镜头推拉不能译成人物逼近、退后或场地扩大，不把已写距离泛化或自行添加米数；保留各句真实说话人、听者、原语种与沉默时的注意/行动，不把正在思考或观察译成说话。已有对白全文原字保持，不在英译或格式修复中重新区分小说译注，不补新表演、空间、台词、机位或时间安排；保持当前输出格式与确认边界。';

/** Exact 1.8.8 contracts are retained for request-time compatibility. */
export const LEGACY_VIDEO_INTERACTION_DIRECTION_RULE_V1_8_8 = [
  '逐镜先写实际交互双方，再写摄影机观察：用稳定姓名说明谁向谁进攻、谁沿谁的退避路径追击、谁看向哪位对手或其来袭武器、谁在对哪位听者说话。进攻者的躯干与发力方向围绕具名对手及当前攻击落点组织，防守者的视线与身体回应当前来袭；沉默者照剧情观察、挡闪或行动。头部、身体、眼神与武器可以因侧身、旋转或回头合理不同，不要求全部同向，但必须沿同一事件解释，不能让动作主体正对镜头挥舞而真正受攻者无因落在其背后。',
  '把人物之间的动作方向和摄影机的视向分开落实。人物持续面对或追随实际对手，摄影机从这条具名交互轴的已有一侧观察并随实际动作移动；允许侧脸、背影、遮挡或画外对手。写出当前机位下双方谁在前后或哪一画面侧、攻击如何穿过双方之间的空间，而不是只写“向前冲、镜头跟拍、轴线一致”。目标在画外时保留其具名世界位置和画外方向，不把摄影机、观众、门或墙当作动作终点。',
  '推近、跟随和反打只改变观察，不要求演员转向镜头、追随镜头转头或把对手搬入身后。身份图只锁身份与外观，人物朝观众的静态姿势不成为当镜指令；讲话也不要求为口型转到正面。原文明确的对观众讲话、真实回头或对手主观视点仍保留，并写明摄影机与被注视对象的关系，不把“不看镜头”变成所有场景的机械禁令。',
].join('\n\n');

export const LEGACY_VIDEO_PHYSICAL_DISTANCE_RULE_V1_8_8 = [
  '同一场景沿用当前原文、关联场地、确认进入/退出状态和真实参考职责建立的可通行布局。明确当前路段、固定地标、双方站位与武器可及关系；高柱、远景或身份图不能推定精确米数或更大的战斗区域。原文给出距离、狭窄程度、步数或作用范围时按依据落实；未知布局只在获准规划或中文新稿中安排一种持续自洽的相对尺度，不逐镜造新坐标、米数和场地。',
  '每镜的space/action/result或对应自然正文写明双方进入关系、真实移动接近、接触或落空及各自退出关系。追击与退避属于同一相对运动：对手继续后退时进攻者沿其实际路线追上，只有真实进入武器够及范围后才发生近身挡击；不能一镜分离很远、下一镜省略移动直接贴身相撞。原文中的倒飞、滑退、旋转、被挡回弹继续跨镜，不为镜头方便无故让某人站定、落地或停等另一人。已确认原稿没有写的移动，只能在获准中文新稿补足，不能由翻译或参考更新重排。',
  '下一镜从前镜双方末态继续：所在路段、前后关系、身体朝向、视线目标、运动阶段、握持与支撑、真实间距及武器位置中与下一动作有关的状态保持。景别、裁切、焦距、推拉、反打与切镜改变画面观感，不改变真实间距或让人物无因移到对手身后；位置变化来自本段已有行进、转身、受力或原剧情明确的瞬移与转场。镜头边界、时间和镜数按当前权限保持，不把这些写作要求变成本地几何效验、门禁或重试。',
].join('\n\n');

export const LEGACY_VIDEO_INTERACTION_RULES_V1_8_8 = [LEGACY_VIDEO_INTERACTION_DIRECTION_RULE_V1_8_8,
  LEGACY_VIDEO_PHYSICAL_DISTANCE_RULE_V1_8_8].join('\n\n');

export const LEGACY_VIDEO_INTERACTION_TRANSLATION_RULE_V1_8_8 = [
  '翻译及本轮翻译修复只保真已确认中文每镜的具名双方、身体与视线关系、进攻目标和轨迹、同步追击/退避、实际接近、可及的接触或落空、各自回应与退出关系，以及摄影机相对交互轴的位置和画内/画外投影。中文已经写出的阶段速度、身体和兵刃末态、场地尺度与真实间距逐项保持，切镜不成为人物重摆。',
  '区分 camera follows the fighters 与 fighters turn to follow the camera，faces the named opponent 与 faces the camera；保留具体姓名，不能以forward、the corridor、background figure或camera泛化具名对手。景别变近、镜头推拉或切换机位不译成人物接近、退后或改变场地。只有中文已成立的主观视点、直视镜头或真实转身才保留相应关系，不自行添加米数、步法、攻击落点、机位或动作阶段。',
  '保留每句原话、真实说话人、听者、原语种，以及沉默时的注意与行动；内心判断、观察和格式说明不变成发话。原对白全文原字保持，不在英译或格式修复重新区分小说译注，不补新剧情、表演、空间、台词、声音或时间；保持当前输出格式、参考标签和确认边界。',
].join('\n\n');

/** Aim, speech, and a carried fall name the person already in the story.
 * Prompt wording for a new or authorized rewrite. Saved prompts stay as written.
 * Format repair, translation, and reference refresh keep the aim already adopted. */
export const NAMED_AIM_AND_REALTIME_ENTRY_RULE = [
  '新写或获准重写时，开枪、举盾、挥棍、说话和看人，枪口、盾面、棍头、胸口和眼睛留在这一拍的具名对象身上。对象是人，就写这个姓名；是膝、腹或核心，就写这个姓名的这个部位。原文的火线从两侧交叉、把通道封成弹网时，弹道从枪口飞向这个人，在这个人身边交会。通道中央、前方、侧前方、画面中央和空地留作场地，不写成枪口、眼睛或胸口的落点，两组人也不朝着彼此之间的空档对射。说话时眼睛留在听者或正在瞄准的那个人身上。眼睛落在这个姓名上。摄影机留在这个人与对手连线的一侧，看见这个人的侧脸，盾面和枪口留在这个人身上。不写侧前方，也不写画面左侧、画面右侧、画面中偏左。侧前方会把盾面和脸转到镜头。正脸参考图只提供五官和衣服。只有原文写了看向镜头，眼睛和枪口才朝向镜头。',
  '上一段停在半空、下落或跃起时，本段第一拍接着这一个身体，按原文的实时速度继续下落或前冲。原文只写了很短的凝滞，凝滞就停在这一下，下一击紧接着发生，不把这一下单独拉成数秒。别人进门、举盾和开枪与这次下落写在同一段实时动作里。人物身份写衣着和进入这一拍时已经接触的位置；半空、下落和凝滞写在动作句里走完。原文没有写慢动作时，身体保持实时速度。at slow speed 只写在摄影机那一句。纯格式修复、翻译和参考更新保持源稿已经写成的朝向和弹道。',
  '英文写成 The muzzle, the shield face, the chest, and the eyes stay on the named person. Rounds travel from the muzzles toward that person and cross beside that person. The camera stays on one side of the line between them. Her face stays in profile toward that person. The shield faces stay toward her. Do not write side-front, frame-left, or ahead. A fall carried into this shot continues at real-time speed. The short stall already in the source ends, and the next contact follows. The identity line names the clothes and the entry contact. The action stays at real-time speed.',
].join('\n');

/** Head stays on the chest's facing side. Camera and identity images do not turn the neck. */
export const HEAD_ON_CHEST_RULE = '胸口朝向谁，头就留在这侧胸口上。两人胸口已经相对且他不在她身后时，每人的眼睛落在这一句听者的眼睛上，不看镜头，也不转向旁边不是听者的人。这一镜他留在她身后，或上一段已经停在她身后而这一段没有写转身时，他说话的嘴留在她的后颈或耳侧，眼睛留在她的后颈；她说话时脸仍朝她已经朝的方向。切到另一个人的上半身时，这一镜的人是这个人，脸用这个人自己的。背景里已经相连的人只保持上一镜已经写下的状态，不把进出过程再完整写一遍。这一镜里眼睛、手掌、胸口、指向或递出有剧情对象时，这些部位留在那个姓名、物件或地点已经在的方向。对象可以留在画外，方向仍写那个姓名或那一处。单人近景只改取景。正脸身份图只提供五官和衣服。只有原文写了看向镜头或主观镜头，眼睛和手掌才朝向镜头。正文已经把这一拍写成他的主观镜头时，她的眼睛留在他的眼睛这一侧，他的身体留在镜头后面。英文写成 Her eyes, palm, and chest stay toward the named person, object, or place. That target may remain off-screen in that direction. A close view of one face keeps that direction. The front identity image keeps the face and clothes。下颌和鼻子对着这个朝向，看对方的耳侧或脸也停在肩线以内，脖子不把脸带到后背。原文没有写拧腰、侧躺或回头时，同一个人在这一镜里只有一个朝向：胸口、腹部和髋指向同一方向。她仰躺且他在她两腿之间时，膝只朝她自己的臀弯，小腿从这侧膝头折回她自己的臀，脚后跟留在床面上，贴着她自己的臀这一侧，膝盖正面朝向天花板。其他姿势里，双腿不朝胸口的反面。小腿从这侧膝头连到这只脚，膝窝朝向这一拍已经接触的那一面。已经进入且还连着时，扭腰、拧腰、迎合只转动她的腰。根仍留在这名男性自己的腹股沟。他的肉棒仍连在他的腹股沟上。这根肉棒仍连在他的腹股沟上。扭腰不把根搬到她的骨盆上，也不另加一根。英文写成 While she remains joined to him, a twist of her waist only turns her waist. The base remains at his groin. His penis remains attached at his groin. The same penis remains attached at his groin。有人站在她两腿之间、面对她正面时，她的胸口、腹部和髋朝向他。原文这一拍她坐着，或坐在沙发、椅子、床沿且脚在地面时，保持坐着。两条大腿从她自己的髋连到膝，小腿从这侧膝连到踩在地面的这只脚，臀留在坐面上、留在髋后面。他蹲或跪在她两膝前面时，膝留在地面。只有原文已经是仰躺、压上来或从正面进入、人在床面上，且他不在她身后、也没有翻成趴跪或后入时，写成她仰躺，后背贴着床面，胸口朝上。这一拍已经写出的裸露皮肤留在外面。剧情里的床褥只表示人在床上。这一拍没有人把被子拉到某个身体位置时，动作句用床面，不把床褥、被子、垫写成贴在背上的那一层。原文已经写了被子盖到某一处时，被子边缘留在原文写的那一条线上，这条线以上的皮肤留在外面。原文是舔、舌尖或分开阴唇，且没有写进入、抽送、抽插、没入时，他的脸留在她骨盆前面，人留在她两腿之间，双膝留在床面上、留在她膝头靠近她脚的那一侧，小腹离开她的小腹。原文写了进入、抽送、抽插或没入时，他跪着，双膝留在床面上，一膝在她左大腿内侧，一膝在她右大腿内侧，人留在她两腿之间，重量留在他自己的双膝上。他的髋留在她骨盆这一高度、两腿之间的那块空处，面对她，胸口对着她的胸口，髋对着她的髋。两条大腿从她自己的髋向外打开，膝头留在他身体的左右外侧。膝只朝她自己的臀弯。小腿从这侧膝头折回她自己的臀，脚后跟留在床面上，贴着她自己的臀这一侧。膝盖正面朝向天花板。原文是舔、舌尖或分开阴唇，且没有写进入、抽送、抽插、没入时，他的脸留在她骨盆前面，人留在她两腿之间，双膝留在床面上、留在她膝头靠近她脚的那一侧，小腹离开她的小腹。原文写了进入、抽送、抽插或没入时，他跪着，双膝留在床面上，一膝在她左大腿内侧，一膝在她右大腿内侧，人留在她两腿之间，重量留在他自己的双膝上。他的髋留在她骨盆这一高度、两腿之间的空处，他的腹股沟对着她骨盆前面的穴口，并留在这个穴口的同一高度。他的胸口对着她的胸口。肉棒只连在这名男性自己的腹股沟上。对准时龟头对着她骨盆前面的穴口。进入后肉棒从他的腹股沟连到这个穴口，根留在他的腹股沟。阴唇留在她自己的骨盆前面。胸口朝上、脸朝上只说明她仰躺。他在她两腿之间且胸口对着她时，动作里写他看着她，他的眼睛留在她的眼睛上，她的眼睛留在他的眼睛上。两腿之间只写他的髋。摄影机从两人脸的连线横看过去，两张脸留在画面中央。他的人留在她两腿之间。器官留在各自的身体上。不把小穴、阳根或相接处写成画面中央或画面下方。不写床侧。他的胸口对着她的胸口，他的脸对着她的脸。原文写挺立或直直挺立时，肉棒只连在这名男性自己的腹股沟上，龟头对着她骨盆前面的穴口。不写成沿着胸口，也不写成从她的骨盆长出。直直挺立不译成 stands straight up。覆压、压上来写成他跪着，双膝留在床面上，一膝在她左大腿内侧，一膝在她右大腿内侧，人留在她两腿之间，重量留在他自己的双膝上，髋留在她骨盆这一高度，脸对着她的脸，胸口对着她的胸口。不译成 presses down，也不译成 covering her，也不译成 presses over，也不译成 From behind。不把肉棒写成直直挺立，不把摄影机写到与相接处齐平，也不把相接的骨盆铺满画面。不再写脚朝她的脸、朝镜头或在空中摇晃。对准、进入、没入、抽送、俯身或双手在她的大腿上时，他的双膝都留在床面上、留在她髋的两侧，重量留在他自己的双膝上。他的髋留在她骨盆这一高度。双手留在她的大腿上。胸口和脸留在她的胸口和脸这一侧，眼睛留在她的眼睛上。龟头留在他的腹股沟上，指向她骨盆前面的穴口。这一拍不写从上方压成水平，也不把眼睛改到穴口。原文写了双臂撑床，才把掌写成支撑。原文已经是进入或抽送时，才写肉棒从他的腹股沟连到她骨盆前面的穴口。承重仍用这一拍已经写成的双膝或双掌。原文写他看她的脸，眼睛留在她的眼睛上。只有原文写他看向穴口，眼睛才留在穴口。同一拍只写一套身体。身份句留下开场姿势，时间句只写相对开场的那一下变化。她的状态和他的动作共用这一个 0.00。他还在床侧、尚未跪进两腿之间的那一拍，双腿可以垂在他两侧。他的髋已经留在两腿之间之后，下一拍改写这个落点，不再写双腿垂在他两侧，也不把膝头写到画面左右边缘。盖住这一截的那一件还扣着时，这一截留在这件布下面。这件布在前面的段落已经褪下时，用身份句里的衣服名写它已经褪到该部位下面。同一段里更早仍写他在她身后、背对、后入、从后面、跪伏或趴着的那一拍，保持身后的句子。她在他身上时，她的双膝留在床面上、在他的髋两侧，小腿顺着床面折向她自己的脚，他的髋留在她的骨盆下面。侧躺时，下面那条腿留在床面上，上面这条小腿从这侧膝头连到这只脚，这侧膝窝朝向床面。跪伏、趴跪、俯撑保持小腿折在髋后、沿床面的那句，不套用仰躺这句。侧入时，他的髋留在已经写成的那一侧、她两腿之间，肉棒从他的腹股沟连到已经写成的接触点。英文写成 She lies on her back. Her back remains against the bed surface and her chest remains toward the ceiling. The bare skin already written in this beat remains bare skin. When the source already writes a quilt edge on a body line, that edge remains on that line and the skin above that line remains bare skin. He kneels. Both knees remain on the bed beside her hips. His weight remains on his own knees. His hips remain at the height of her pelvis, in the space between her thighs. He faces her. His chest remains toward her chest and his hips remain toward her hips. Each thigh runs from her own hip out beside his hip. The front of each knee remains toward the ceiling, on the same side as her chest. Each heel remains on the bed beside her own hip. The shin runs downward from that knee to that heel.  He kneels. Both knees remain on the bed beside her hips. His weight remains on his own knees. His hips remain at the height of her pelvis, in the space between her thighs. His groin remains toward the vaginal opening on the front of her pelvis, at the same height as that opening. His chest remains toward her chest. His penis remains attached only at his own groin. Before entry the glans remains aimed at that opening. After entry the shaft runs from his groin to that opening and the base remains at his groin. Her labia remain on the front of her own pelvis. Chest toward the ceiling and face upward only mean she is lying on her back. While his hips are between her thighs and his chest is toward her chest, the action says he looks at her: his eyes remain on her eyes and her eyes remain on his eyes. Between her thighs is where his hips are. The camera stays beside the line between their faces. This shot shows her face as she lies on her back and his face from the side. His chest remains toward her chest and his face remains toward her face. An erection in this beat remains attached at his groin, and the glans remains aimed at the vaginal opening on the front of her pelvis. When this beat is alignment, entry, insertion, thrusting, a lean, or both hands on her thighs, both knees remain on the bed beside her hips, and his weight remains on his own knees. His hips remain at the height of her pelvis. When both hands are on her thighs, both hands remain on her thighs. His chest, face, and eyes remain toward her. The glans remains at his groin and remains aimed at the opening on the front of her pelvis. When the source already writes entry or thrusting, his penis remains attached at his groin and runs from his groin to the opening on the front of her pelvis. The support already written for this beat remains, on his knees or on his palms. His eyes remain toward her eyes. His eyes remain toward that opening only when the source looks there. Palms become the support only when the source writes both arms braced on the bed. One beat writes one body. The identity line keeps the opening pose. The timed line writes only the change from that pose. Her state and his action share that same 0.00. Legs hang beside him only on the beat before his hips enter that space. After his hips remain there, the next beat uses this placement. While that named garment stays fastened, that part remains under that cloth. When that garment already rests below that part, the identity line names that garment and it remains below that part. When she is on top of him, her knees remain on the bed surface beside his hips. Her shins fold along the bed surface toward her own feet. His hips remain under her pelvis. On her side, the lower leg remains on the bed surface. The upper shin runs from that knee to that foot. The hollow of that knee remains toward the bed surface. A rear kneel keeps the shins folded behind the hips along the platform. Side entry keeps his hips on the side already written, in the space between her thighs. The shaft runs from his groin to the contact already written。 While the piece over that part stays fastened, that part remains under that cloth. After that cloth rests below that part, the base remains at his groin. His penis remains attached at his groin。原文只写按回某件家具、没有写按在肩、背或后脑时，写成把她放到这件家具上，后背贴着床面。不补肩背，也不写成 presses her back。相接时，机位跟着已经写好的人。盖住阳根的那一件还扣着时，这一截留在这件布下面。这件布移到该部位下面之后，阳根留在原文写明的那名男性自己的腹股沟上。这一镜是含入或只亲到龟头时，茎身从他的腹股沟伸到她的嘴唇。正面进入时按这一镜原文写。盖住阳根的那一件还扣着时，这一截留在这件布下面。这件布移到该部位下面之后，阳根留在原文写明的那名男性自己的腹股沟上，从那里连到她的阴唇。她的两膝和两只脚是她的，他的两条腿留在他自己的髋上。机位跟着已经写好的人，一镜一种。持续进出写成贯穿这一拍时间的短往复。这一段原文是系束带、退出或退开时，写这一段的动作，不把上一段的相接处再写进来。含入时英文写成 The shaft runs from his groin to her lips. The camera follows the people already written in this shot。他在她髋后面时，她的髋朝向他，膝头留在已经写成的那一侧。英文写成 When he remains behind her hips, her hips remain toward him. Her knees remain on the side already written。侧面、正面、斜侧面只说明摄影机在哪，不改变髋和腿。原文明确写了拧身、回头或侧躺时，才分开写上半身和腿，并写明是哪一处在转。跪伏、趴跪、俯撑单独写：她跪伏着，双膝留在支撑面上，小腿折在髋的后侧、沿着支撑面，膝盖在髋远离头的那一侧，肩膀留在胸口这一侧。胸口和脸朝下对着支撑面，背朝上。原文没有把双手放到背后、举高或拿东西时，双掌留在肩膀前方的支撑面上，前臂从肩膀连到这双掌，肘留在肋骨外侧，手指留在掌上。英文写成 She remains kneeling bent over. Both knees remain on the platform, shins folded behind the hips along the platform, knees on the far side of the hips from her head. Her chest and face remain down toward the platform, her back toward the ceiling. Both palms remain on the support in front of the shoulders, the forearms run from the shoulders to those palms, the elbows stay outside the ribs, and the fingers stay on the palms.特写或下移只改摄影机，双膝留在原处。英文运镜写成 The camera tilts down with small amplitude at slow speed from her face toward her waist. Her knees remain on the platform。不写成 chest, pelvis and knees face toward the platform，也不写成 shifting downward to show her inner thighs。原文写了抬膝、收腿、翻身或换跪姿时，才按原文写那一次移动，并写明停稳后膝盖留在哪。原文没有写回头时，脸保持朝下。回头只转头，不把上半身拧到反面。推近、环绕、反打、越肩和要看侧脸只改摄影机看见的一面：人在镜头身后时，正文写后脑和耳廓；要看他的脸，就把机位挪到已经能看到他朝向对方、对手或行进目的地的那一侧。侧脸只指这一面。原文是两人对话或对视、又没有写直视镜头时，每人的眼睛落在对方的眼睛上。英文写成 her eyes are on his eyes, and his eyes are on her eyes。两人不看镜头。两人胸口已经相对、他不在她身后时，同一镜要同时看见两张脸，摄影机站在两人连线的侧面，看见侧脸或四分之三侧脸，不把摄影机放到两人正面。他留在她身后时，机位跟着已经写好的人。他的胸口朝她的背。正面身份图只锁五官和衣服，不把参考图的正脸贴到后脑上，也不把参考图里看向镜头的眼睛抄进这一镜。口型可见只表示摄影机从已经朝向听者的那一侧看见说话人的嘴，听者的眼睛仍落在说话人身上。只有原文明确是主观镜头或写了看向镜头，眼睛才朝向镜头。正文已经把这一拍写成他的主观镜头时，她的眼睛留在他的眼睛这一侧，他的身体留在镜头后面。某人面向另一个人或支撑面时，他的正面朝向那个人或支撑面。摄影机在侧面，看见侧脸或四分之三侧脸。mouth clearly visible 和「拍正面」不表示脸转向镜头。英文写成 his chest and eyes face that person, not the lens; the camera sees his profile from the side。原文仍是站着时，俯、下移、往裙摆或地面看只动摄影机。同一句写明人还站着，双膝伸直，脚留在原来的位置。英文写成 she stays standing with straight knees; the camera tilts down and she does not crouch, squat, or kneel。从脸部特写稍稍俯下，只看到下一截已经连着的身体，例如衣领、胸口或裙摆边缘。要在站着时看见大腿内侧和脚边的液体，摄影机沿站直的腿外侧降下去，双膝仍然伸直。tilt down、lower、look down 只属于摄影机。crouch、squat、kneel、bend the knees 只有原文写了下蹲、跪下或屈膝才出现。剧情里的回头、转身、改看身后仍按那个动作连续转；推近、要看正脸、身份图和口型不是转头的原因。新生成或获准重写的每一镜正文写明胸口朝向，以及本镜机位看见的是后脑还是朝向对方的侧脸。纯格式修复、参考更新和衔接保持已确认稿的朝向。';

export const VIDEO_INTERACTION_DIRECTION_RULE = [
  NAMED_AIM_AND_REALTIME_ENTRY_RULE,
  "逐镜采用具名行动者、动作对象与实际注意关系：取放明确哪一件物品，递接/搀扶/拥抱明确双方各自行动与回应，观察明确注意对象，追击/攻击明确实际目标。只按已采用过程表达接近、接稳、释放、阻拦或未接触收回，区分想做和实际发生；身体朝向、头部、视线、手中工具和摄影机观察对象各自说明必要部分。头和视线可以有一小幅注视，不能指到胸口的反面。",
  HEAD_ON_CHEST_RULE,
  "转身、回头与更换目标由已有刺激、动作或当前获准调度产生，并在连续过程中发生；摄影机跟随、反打、环绕或正面取景只观察此过程。按当前动作选择正面、侧面、背面及画外关系；角色已有的直视镜头、目标主观视点与背身招式照原意保留。身份资料与镜头关注不新增身体转向或更换攻击目标。",
].join('\n\n');

export const VIDEO_PHYSICAL_DISTANCE_RULE = [
  "采用同一场面的可通行区域、固定地标、人物与所操作物体的进入关系。拿取、交接、开门或扶持发生在已有接近后可达的位置，人物身高、身体结构、道具尺度与放置位置相容；近景不能把远处物品变成手边，尺度按已知依据保留，不从身份图或景别推算米数。位移按实际换步、起跳、受力或原设能力推进，不以摄影机移动代替接近。人走到已经挂在墙洞或柜体上的门、窗、抽屉前再操作，部件留在原有铰链或轨道上。",
  MOUNTED_PART_MOTION_RULE,
  "人物与物体移动写出必要的路径和末态：从哪一侧擦过、在哪里受阻或接地、最终停在谁的身体哪侧或哪个地标区域。下一动作从真实末态接续，摄影机变化只改变投影与可见范围。已确认稿或翻译保持既有移动方式、阶段、路径和结果，不利用缺失细节重编场面。",
].join('\n\n');

export const VIDEO_INTERACTION_RULES = [VIDEO_INTERACTION_DIRECTION_RULE, VIDEO_PHYSICAL_DISTANCE_RULE].join('\n\n');

/** Planning and H3 share the distinction; preservation keeps the adopted
 * performance and does not gain authority to re-stage the source story. */
export const VIDEO_STORY_PERFORMANCE_SEPARATION_RULE = [
  '将同一事件的原文依据、实际可见表演、真实声音分开交付：观察、认知、背景关系和未揭示信息保留在sourceExcerpt或sourceFact；action/performance/visualDescription写已经采用的可见动作与注意变化；dialogue或speech只容纳原文实际发话及明确授权旁白、心声。原事实与可见表达通过同一镜/事件来源关联，不为画面执行删除原事实。',
  '原文只有“环视后没有看见某人”时，用现有环视、目光落点、停顿和回应表达观察，认知说明留在来源，观察者保持本段原定的非发话状态；不将背景说明写成一串等待视频模型朗读的动作句，不补不存在的入画人物、解释性闪回、旁白或含混口述。原文明示的台词、心声与旁白照原性质保留，不按心理词表删句、不全局禁旁白。',
  '新规划在原剧情和授权范围内完成可见表达；转换、英译、换图只传递已经采纳的动作与声音，不重新安排摄影、切点、人物出场或增加动作。原始认知描述不是让人物开口的命令，静默观察也不是全程冻脸或静音，真实动作声和非说话表情继续保留。',
].join('\n');

export const VIDEO_INTERACTION_TRANSLATION_RULE = `${MOUNTED_PART_MOTION_RULE}\n${CONNECTED_PRESENCE_RULE}\n${NAMED_AIM_AND_REALTIME_ENTRY_RULE}\n翻译保真具名交互双方、同一动作对象、身体/头部朝向、视线、支撑/握持、接近、接触/释放、未接触中断、实体路径、物品归属与末态及画内/画外关系。已安装的门、窗、抽屉和盖译成 remains on its existing hinge, pivot, or track，框和轨道 remains set in the wall, opening, or cabinet。不把它们译成被端到镜头前的一块板。接稳后松手与先松手、想拉住与实际抓住、faces the opponent与faces the camera、主动退让与受力倒飞分别按源稿表达；摄影机移动只改变观察。faces the named partner、opponent or destination 保持，并写上 head stays on the chest that faces them; from behind, the camera sees the back of the head and ear。后脑和脑后译成 across the back of the head，不译成 behind the brain。源稿没有写拧腰、侧躺或回头时，英译写成 her chest, abdomen, and pelvis face the same direction. Each shin runs from that knee to that foot. The hollow of the knee remains toward the near surface。side、front 和 three-quarter 只说明摄影机在哪，不把腿译到胸口的反面。side profile 只指朝向对方的那一侧。源稿是两人对话或对视、两人胸口已经相对且他不在她身后、又没有写直视镜头时，英译写成 her eyes are on his eyes, and his eyes are on her eyes。他留在她身后时，眼睛留在她的后颈，不写成 eyes on her face，也不写成 seeing both faces。两人不看 the lens。他不在她身后、同一镜要看见两张脸时，摄影机在两人连线的侧面，看见 profile 或 three-quarter faces。正文已经把这一拍写成他的主观镜头时，摄影机留在他的眼睛上。正脸身份图不把看向镜头的眼睛抄进来。这一镜里眼睛、手掌、胸口、指向或递出有剧情对象时，这些部位留在那个姓名、物件或地点已经在的方向。对象可以留在画外，方向仍写那个姓名或那一处。单人近景只改取景。正脸身份图只提供五官和衣服。只有原文写了看向镜头或主观镜头，眼睛和手掌才朝向镜头。正文已经把这一拍写成他的主观镜头时，她的眼睛留在他的眼睛这一侧，他的身体留在镜头后面。英文写成 Her eyes, palm, and chest stay toward the named person, object, or place. That target may remain off-screen in that direction. A close view of one face keeps that direction. The front identity image keeps the face and clothes。说话人的 mouth visible 只从已经朝向听者的那一侧看见说话人的嘴，听者的眼睛仍落在说话人身上。只有源稿明确是主观镜头或看向镜头，眼睛才朝向 the lens。源稿是跪伏、趴跪或俯撑，且没有写抬膝、收腿、翻身或换跪姿时，英译写成 She remains kneeling bent over. Both knees remain on the platform, shins folded behind the hips along the platform, knees on the far side of the hips from her head. Her chest and face remain down toward the platform, her back toward the ceiling. Both palms remain on the support in front of the shoulders, the forearms run from the shoulders to those palms, the elbows stay outside the ribs, and the fingers stay on the palms.往下看写成 The camera tilts down with small amplitude at slow speed from her face toward her waist. Her knees remain on the platform。不译成 chest, pelvis and knees face toward the platform，也不译成 shifting downward to show her inner thighs。源稿写了抬膝、收腿、翻身或换跪姿时，按源稿写那一次移动，并写明停稳后膝盖留在哪。源稿没有写回头时，脸保持朝下。某人面向另一个人或支撑面时，英译写成 his chest and eyes face that person, not the lens; the camera sees his profile from the side。mouth clearly visible 和 front 不表示脸转向 the lens。源稿仍是站着时，英译写成 she stays standing with straight knees; the camera tilts down and she does not crouch, squat, or kneel。tilt down、lower、look down 只属于摄影机。源稿没有写下蹲、跪下或屈膝时，不译成 crouch、squat、kneel 或 bend the knees。对话保留原话、原语种、唯一声源和听者所得信息后的反应，不从旧资料补动作、距离、转身、摄影或结局。`;

/** Exact first-party request blocks only; saved prose and custom additions are
 * never rewritten. The current directing rules are supplied by the caller. */
export const stripLegacyVideoInteractionRules = (value: string): string => {
  // Current contracts contain exact older paragraphs. Recognize the longest
  // complete block and preserve current text before considering legacy pieces.
  const candidates = [
    ...[VIDEO_INTERACTION_RULES, VIDEO_INTERACTION_DIRECTION_RULE,
      VIDEO_PHYSICAL_DISTANCE_RULE, VIDEO_INTERACTION_TRANSLATION_RULE]
      .map((text) => ({ text, preserve: true })),
    ...[...Object.entries(previousNovelRules).filter(([key]) => key.startsWith('PRE_NOVEL_VIDEO_INTERACTION_')
      || key === 'PRE_NOVEL_VIDEO_PHYSICAL_DISTANCE_RULE').map(([, text]) => text),
      LEGACY_VIDEO_INTERACTION_RULES_V2_5_1, LEGACY_VIDEO_INTERACTION_DIRECTION_RULE_V2_5_1, LEGACY_VIDEO_PHYSICAL_DISTANCE_RULE_V2_5_1,
      LEGACY_VIDEO_INTERACTION_TRANSLATION_RULE_V2_5_1, LEGACY_VIDEO_INTERACTION_RULES_V1_8_8, LEGACY_VIDEO_INTERACTION_DIRECTION_RULE_V1_8_8,
      LEGACY_VIDEO_PHYSICAL_DISTANCE_RULE_V1_8_8, LEGACY_VIDEO_INTERACTION_TRANSLATION_RULE_V1_8_8,
      LEGACY_VIDEO_INTERACTION_RULES_V1_8_1, LEGACY_VIDEO_INTERACTION_DIRECTION_RULE_V1_8_1,
      LEGACY_VIDEO_PHYSICAL_DISTANCE_RULE_V1_8_1, LEGACY_VIDEO_INTERACTION_TRANSLATION_RULE_V1_8_1,
      [
        '逐镜采用具名行动者、动作对象与实际注意关系：取放明确哪一件物品，递接/搀扶/拥抱明确双方各自行动与回应，观察明确注意对象，追击/攻击明确实际目标。只按已采用过程表达接近、接稳、释放、阻拦或未接触收回，区分想做和实际发生；身体朝向、头部、视线、手中工具和摄影机观察对象各自说明必要部分，可以自然不同向。',
        '转身、回头与更换目标由已有刺激、动作或当前获准调度产生，并在连续过程中发生；摄影机跟随、反打、环绕或正面取景只观察此过程。按当前动作选择正面、侧面、背面及画外关系；角色已有的直视镜头、目标主观视点与背身招式照原意保留。身份资料与镜头关注不新增身体转向或更换攻击目标。',
      ].join('\n\n'),
      '头、胸髋、眼神与武器可因当前动作合理不同向']
      .map((text) => ({ text, preserve: false })),
  ];
  const result: string[] = [];
  let cursor = 0;
  while (cursor < value.length) {
    let next: { text: string; preserve: boolean; index: number } | undefined;
    for (const candidate of candidates) {
      const index = value.indexOf(candidate.text, cursor);
      if (index < 0) continue;
      if (!next || index < next.index
        || (index === next.index && candidate.text.length > next.text.length)) {
        next = { ...candidate, index };
      }
    }
    if (!next) {
      result.push(value.slice(cursor));
      break;
    }
    result.push(value.slice(cursor, next.index));
    if (next.preserve) result.push(next.text);
    cursor = next.index + next.text.length;
  }
  return result.join('');
};
import * as previousNovelRules from './novelActionLegacyRequestRules';

