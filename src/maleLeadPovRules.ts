/**
 * Dependency-free POV sentences. Prompt catalogs read these while their
 * modules initialize. This file stays a leaf chunk so those catalogs do not
 * form an initialization cycle and blank the window.
 */

export const MALE_LEAD_POV_GENERATION_RULE = `他的主观镜头：本段原文已经有口交、含入、嘴唇含住他这一截，或抽插、抽送、往里送、进入、后入，或这一次进出已经写在这一段里，这一截是他的。正面、后入、侧入、她在他身上，都沿用已经写好的站位。盖住该部位的衣服移到该部位下面之后，这个动作写一拍他的主观镜头。摄影机在他的眼睛上，主观 POV，幅度偏小，速度偏慢，停在她的脸上和这一截相接的地方。她的脸朝着他时，她的眼睛留在他的眼睛这一侧，她的表情留在这一拍。他留在她身后时，这一拍从他的眼睛看见她的背、髋和进入的这一截，她回头时她的脸留在这一拍。他的身体留在镜头后面。口交时茎身从画面下沿他的腹股沟伸到她的嘴唇。每个这样的动作写一次。自动镜数时这一拍单独成一镜，旁边仍留一镜侧面或四分之三。指定镜数时这一拍写进已经覆盖这个动作的那一镜，整镜只用这一种运镜。对白镜仍站在两人连线的侧面。原文这一拍已经指定了别的机位时，沿用原文的机位。亲吻、拥抱和衣着还扣着时沿用原来的机位。英文写成 The camera holds a POV from his eyes with small amplitude at slow speed and remains toward her face and the contact already written. When her face is toward him, her eyes remain toward his eyes and her expression remains in this beat. His body remains behind the camera. The pose already written stays that pose. During oral the shaft runs from his groin at the bottom edge to her lips。`;

export const MALE_LEAD_POV_PROSE_RULE = `他亲眼看见：原文已经有口交、含入、嘴唇含住他这一截，或抽插、抽送、往里送、进入、后入，或这一次进出已经写在这一段里，这一截是他的。在这个动作里写一拍他看着她的脸，也看着自己这一截和她相接的地方。正面、后入、侧入、她在他身上，都沿用已经写好的站位。她的脸朝着他时，写下她的表情。他留在她身后时，他看见她的背、髋和进入的这一截，她回头时写下她的脸。每个这样的动作写一次。亲吻、拥抱和衣着还扣着时沿用原来的写法。`;

export const MALE_LEAD_POV_KEEP_RULE = `正文已经写成摄影机在他的眼睛上的那一拍原句留下。原稿没有这一拍时保持原机位。`;

export const MALE_LEAD_POV_TRANSLATION_RULE = `源稿已经写成摄影机在他的眼睛上时，英译写成 The camera holds a POV from his eyes with small amplitude at slow speed and remains toward her face and the contact already written. When her face is toward him, her eyes remain toward his eyes and her expression remains in this beat. His body remains behind the camera. The pose already written stays that pose. During oral the shaft runs from his groin at the bottom edge to her lips。源稿没有这一拍时保持原机位。`;

export const MALE_LEAD_POV_WITH_DETAIL_RULE = `和「NSFW 视频动作细化规则」写在同一次说明里时，其中他的主观镜头那一拍写入覆盖口交、含入、抽插、抽送、往里送、进入或后入的镜头。正面、后入、侧入、她在他身上都沿用已经写好的站位。其余镜的机位保持。单独见到保真规则或翻译规则时，不新加这一拍。`;
