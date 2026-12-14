// Phrases whose pinyin is easy to get wrong, checked by readings.test.ts with both
// segmenters the app uses. Brackets mark the characters to check, and the expected pinyin
// lists one syllable per bracketed character, in order: ["他[长][得]很高", "zhǎng de"].
// The rest of the sentence is context and isn't checked.
//
// Fixed a misreading? Add its sentence here. Found one you can't fix yet? Add it with a
// `known` note: it is reported on every run as a TODO without failing the suite.
export interface ReadingCase {
  text: string;
  expected: string;
  known?: string; // why this is still misread
}

const c = (text: string, expected: string, known?: string): ReadingCase => ({ text, expected, known });

export const READING_CASES: ReadingCase[] = [
  // 了: le as the particle, liǎo as "finish / understand" and in 不了
  c("他走[了]", "le"),
  c("我明白[了]", "le"),
  c("你吃饭[了]吗", "le"),
  c("看完[了]这本书", "le"),
  c("太好[了]", "le"),
  c("来不及[了]", "le"),
  c("好[了]好[了]", "le le"),
  c("为[了]你", "le"),
  c("除[了]他", "le"),
  c("算[了]吧", "le"),
  c("他受不[了][了]", "liǎo le"),
  c("吃不[了][了]", "liǎo le"),
  c("我做不[了]", "liǎo"),
  c("我[了]解你", "liǎo"),
  c("[了]解[了]", "liǎo le"),
  c("我们都觉得[了]不起", "liǎo"),
  c("一[了]百[了]", "liǎo liǎo"),
  c("他对这里[了]如指掌", "liǎo"),

  // 得: de after a verb or adjective, děi ("must") after a subject, dé ("get") in words
  c("他跑[得]很快", "de"),
  c("你说[得]对", "de"),
  c("写[得]不好", "de"),
  c("做[得]好", "de"),
  c("听[得]懂", "de"),
  c("他唱[得]真好听", "de"),
  c("我累[得]不行", "de"),
  c("他汉语说[得]很流利", "de"),
  c("他[长][得]很高", "zhǎng de"),
  c("还来[得]及", "de"),
  c("我舍不[得]你", "de"),
  c("我觉[得]还行", "de"),
  c("你记[得]吗", "de"),
  c("他变[得]很忙", "de"),
  c("我[得]走了", "děi"),
  c("你[得]去", "děi"),
  c("我们[得]早点睡", "děi"),
  c("你[得]多吃点", "děi"),
  c("我[得]了感冒", "dé"),
  c("他获[得]了冠军", "dé"),
  c("他终于[得]到了", "dé"),
  c("该炮台[得]名于英王乔治二世的女儿", "dé"),
  c("他[只][得]放弃", "zhǐ dé"),
  c("这是难[得]的机会", "dé"),
  c("我不[得]不走", "dé"),
  c("他[得]分了", "dé"),
  c("这本书值[得]一看", "dé"),
  c("他[得]第一名", "dé", "得 right after a pronoun is read as děi; only meaning tells \"got\" from \"must\""),

  // 地: de before the verb it describes, dì as "ground / place"
  c("他慢慢[地]走", "de"),
  c("他高兴[地]说", "de"),
  c("认真[地]学习", "de"),
  c("你好好[地]休息", "de"),
  c("这块[地]很大", "dì"),
  c("掉在[地]上", "dì"),
  c("这个[地]方很大", "dì"),
  c("没有其它醒目[的][地]貌结构", "de dì"),
  c("我们到了目的[地]", "dì"),
  c("他是当[地]人", "dì"),
  c("全国各[地]", "dì"),
  c("我们坐[地]铁去", "dì"),

  // 的: de as the particle, dí / dì in a few words
  c("这是我[的]书", "de"),
  c("他[的]确很忙", "dí"),
  c("你的目[的]是什么", "dì"),
  c("我们打[的]去吧", "dī", "打的 (take a taxi) is read as the particle de"),

  // 着: zhe after a verb, zháo for "reach / catch", zhuó in words
  c("他看[着]我", "zhe"),
  c("门开[着]", "zhe"),
  c("他穿[着]大衣", "zhe"),
  c("他睡[着]了", "zháo"),
  c("别[着]急", "zháo"),
  c("小心[着]凉", "zháo"),
  c("钥匙找不[着]", "zháo"),
  c("我们马上[着]手", "zhuó"),

  // 还: hái "still / or", huán "give back"
  c("你是学生[还]是已经工作了", "hái"),
  c("这个人生[还]是那么难", "hái"),
  c("我[还]没吃饭", "hái"),
  c("我觉得[还]行", "hái"),
  c("我去图书馆[还]书", "huán"),
  c("你什么时候[还]钱", "huán"),
  c("把书[还]给我", "huán"),

  // 行: xíng "go / OK", háng "row / trade"
  c("银[行][行][长]", "háng háng zhǎng"),
  c("不[行]", "xíng"),
  c("骑自[行]车", "xíng"),
  c("我喜欢旅[行]", "xíng"),
  c("他的[行]为", "xíng"),
  c("写一[行]字", "háng"),
  c("这个[行]业", "háng"),
  c("他是内[行]", "háng"),

  // 长: cháng "long", zhǎng "grow / head of"
  c("你[长]大了", "zhǎng"),
  c("他[长]得帅", "zhǎng"),
  c("他是校[长]", "zhǎng"),
  c("孩子的成[长]", "zhǎng"),
  c("我们去[长]城", "cháng"),
  c("这条路很[长]", "cháng"),
  c("[长]江很长", "cháng"),

  // 重: zhòng "heavy / important", chóng "again"
  c("他[重]新开始", "chóng"),
  c("请[重]复一遍", "chóng"),
  c("我去过[重]庆", "chóng"),
  c("这个箱子很[重]", "zhòng"),
  c("这很[重]要", "zhòng"),
  c("我的体[重]", "zhòng"),

  // 都: dōu "all", dū "capital"
  c("我们[都]去", "dōu"),
  c("北京是首[都]", "dū"),
  c("我住在成[都]", "dū"),
  c("大[都]市", "dū"),

  // 为: wèi "for", wéi "be / act as"
  c("因[为]下雨", "wèi"),
  c("[为]什么", "wèi"),
  c("我认[为]不对", "wéi"),
  c("他成[为]了老师", "wéi"),
  c("我以[为]你走了", "wéi"),
  c("[作][为]学生", "zuò wéi"),

  // 只: zhǐ "only", zhī (measure word)
  c("我[只]有一个", "zhǐ"),
  c("这[只]是开始", "zhǐ"),
  c("一[只]猫", "zhī"),
  c("两[只]手", "zhī"),

  // 种: zhǒng "kind / seed", zhòng "to plant"
  c("这[种]书", "zhǒng"),
  c("花的[种]子", "zhǒng"),
  c("我们去[种]树", "zhòng"),
  c("他在农村[种]地", "zhòng"),

  // 少: shǎo "few", shào "young"
  c("人很[少]", "shǎo"),
  c("多[少]钱", "shǎo"),
  c("一个[少]年", "shào"),
  c("那个[少]女", "shào"),

  // 好: hǎo "good", hào "like"
  c("很[好]", "hǎo"),
  c("你的爱[好]是什么", "hào"),
  c("孩子很[好]奇", "hào"),
  c("他很[好]客", "hào"),

  // 便: biàn "convenient", pián (便宜)
  c("很方[便]", "biàn"),
  c("随[便]坐", "biàn"),
  c("我顺[便]去买菜", "biàn"),
  c("这个很[便]宜", "pián"),

  // 觉: jué "feel", jiào "sleep"
  c("我[觉]得", "jué"),
  c("我的感[觉]", "jué"),
  c("我要睡[觉]了", "jiào"),
  c("我想睡午[觉]", "jiào"),

  // 教: jiāo "teach", jiào in words
  c("他在大学[教]书", "jiāo"),
  c("你[教]我中文", "jiāo"),
  c("我们的[教]室", "jiào"),
  c("[教]育很重要", "jiào"),
  c("我想请[教]你", "jiào"),

  // 差: chà "lacking / bad", chāi "errand", chā "difference"
  c("[差]不多", "chà"),
  c("质量很[差]", "chà"),
  c("我[差]点忘了", "chà"),
  c("他去出[差]了", "chāi"),
  c("有什么[差]别", "chā"),

  // 干: gān "dry", gàn "do"
  c("很[干]净", "gān"),
  c("饼[干]", "gān"),
  c("你[干]什么", "gàn"),
  c("我去[干]活", "gàn"),
  c("他很能[干]", "gàn"),

  // 乐: lè "happy", yuè "music"
  c("生日快[乐]", "lè"),
  c("我喜欢音[乐]", "yuè"),
  c("这个[乐]器", "yuè"),

  // 数: shù "number", shǔ "count"
  c("我喜欢[数]学", "shù"),
  c("[数]一[数]", "shǔ shǔ"),
  c("星星[数]不清", "shǔ"),

  // 发: fā "send / emit", fà "hair"
  c("我[发]现了", "fā"),
  c("他[发]烧了", "fā"),
  c("我去理[发]", "fà"),

  // 处: chǔ "handle / get along", chù "place"
  c("我来[处]理", "chǔ"),
  c("我们相[处]得很好", "chǔ"),
  c("有什么好[处]", "chù"),
  c("到[处]都是人", "chù"),

  // 应: yīng "should", yìng "respond"
  c("你[应]该去", "yīng"),
  c("我还不适[应]", "yìng"),

  // 相: xiāng "mutual", xiàng "appearance / photo"
  c("我[相]信你", "xiāng"),
  c("我们照[相]吧", "xiàng"),
  c("这张[相]片", "xiàng"),

  // 调: diào "tone / survey", tiáo "adjust"
  c("我们去[调]查", "diào"),
  c("中文有四个声[调]", "diào"),
  c("开空[调]", "tiáo"),
  c("我们[调]整一下", "tiáo"),

  // 空: kōng "empty / sky", kòng "free time"
  c("新鲜[空]气", "kōng"),
  c("蓝色的天[空]", "kōng"),
  c("你有[空]吗", "kòng"),

  // 当: dāng "be / when", dàng "appropriate / treat as"
  c("[当]然可以", "dāng"),
  c("[当]时我不在", "dāng"),
  c("我上[当]了", "dàng"),
  c("这样不适[当]", "dàng"),

  // 背: bēi "carry on the back", bèi "back / recite"
  c("我的[背]包", "bēi"),
  c("我[背]疼", "bèi"),
  c("他在[背]课文", "bèi"),

  // 难: nán "hard", nàn "disaster"
  c("这很困[难]", "nán"),
  c("我很[难]过", "nán"),
  c("一场灾[难]", "nàn"),

  // 给: gěi "give", jǐ in words
  c("[给]你", "gěi"),
  c("能源供[给]", "jǐ"),

  // 假: jiǎ "fake", jià "holiday"
  c("这是[假]的", "jiǎ"),
  c("我们放[假]了", "jià"),
  c("我要请[假]", "jià"),
  c("暑[假]快到了", "jià"),

  // 要: yào "want", yāo "demand"
  c("我[要]去", "yào"),
  c("很重[要]", "yào"),
  c("他的[要]求", "yāo"),

  // 会: huì "can / meeting", kuài (会计)
  c("我[会]说中文", "huì"),
  c("我们去开[会]", "huì"),
  c("她是[会]计", "kuài"),

  // 中: zhōng "middle", zhòng "hit"
  c("我在[中]国", "zhōng"),
  c("他[中]奖了", "zhòng"),
  c("他看[中]了这件衣服", "zhòng"),

  // 量: liàng "amount", liáng "measure"
  c("[数][量]很多", "shù liàng"),
  c("[量]一下体温", "liáng"),

  // 和: hé "and", huo / huó in words
  c("我[和]你", "hé"),
  c("今天很暖[和]", "huo"),
  c("妈妈在[和]面", "huó"),

  // more polyphones common in everyday text
  c("物价下[降]", "jiàng"),
  c("敌人投[降]了", "xiáng"),
  c("我去过西[藏]", "zàng"),
  c("他把钱[藏]起来", "cáng"),
  c("[朝][鲜]在亚洲", "cháo xiǎn"),
  c("早上的[朝]阳", "zhāo", "朝阳 is zhāoyáng (morning sun) but also Cháoyáng (the Beijing district); pinyin-pro reads the name"),
  c("三[角]形", "jiǎo"),
  c("他演主[角]", "jué"),
  c("这个[角]色", "jué"),
  c("我们[结]婚了", "jié"),
  c("这张桌子很[结]实", "jiē"),
  c("我今天很[累]", "lèi"),
  c("积[累]经验", "lěi"),
  c("我[没]有钱", "méi"),
  c("村子被水淹[没]了", "mò"),
  c("我[参]加比赛", "cān"),
  c("这是人[参]", "shēn"),
  c("他在[倒]车", "dào"),
  c("我给你[倒]水", "dào"),
  c("他摔[倒]了", "dǎo"),
  c("这是一个[传]说", "chuán"),
  c("他写了自[传]", "zhuàn"),
  c("[正]月十五", "zhēng"),
  c("我[正]在吃饭", "zhèng"),
  c("他是[大]夫", "dài"),
  c("我在[大]学学习", "dà"),
  c("像雪[似]的", "shì"),
  c("他[似]乎很累", "sì"),
  c("这张纸很[薄]", "báo"),
  c("基础[薄]弱", "bó"),
  c("我[削]苹果", "xiāo"),
  c("我[尽]量来", "jǐn"),
  c("我会[尽]力", "jìn"),
  c("我去[盛]饭", "chéng"),
  c("很丰[盛]的晚餐", "shèng"),
  c("我怎么[称]呼你", "chēng"),
  c("这个图形是对[称]的", "chèn"),
  c("我来[系]鞋带", "jì"),
  c("我们的关[系]", "xì"),
  c("她很[漂]亮", "piào"),
  c("树叶在水上[漂]着", "piāo"),
  c("下了一[场]雨", "cháng", "场 is cháng for rain and other events, chǎng for matches and venues; pinyin-pro has no word for this"),
  c("我们去操[场]", "chǎng"),
  c("他[曾]经来过", "céng"),

  // tone sandhi of 一 and 不, which pinyin-pro applies itself
  c("[一]个人", "yí"),
  c("[一]本书", "yì"),
  c("第[一]", "yī"),
  c("[一]月", "yī"),
  c("[不]对", "bú"),
  c("[不]好", "bù"),
];
