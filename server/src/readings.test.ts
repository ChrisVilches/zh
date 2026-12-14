// Sentences pinyin-pro gets wrong on its own, or that a rule in readings.ts could break.
// Each is read with both segmenters the app uses: jieba (server) and Intl.Segmenter (web).
// When you fix a misreading, add the sentence here.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Jieba } from "@node-rs/jieba";
import { dict } from "@node-rs/jieba/dict.js";
import { readWords } from "./readings.ts";

const jieba = Jieba.withDict(dict);
const segmenter = new Intl.Segmenter("zh", { granularity: "word" });
const SEGMENTERS: Record<string, (text: string) => string[]> = {
  jieba: (text) => jieba.cut(text),
  intl: (text) => [...segmenter.segment(text)].map((s) => s.segment),
};

const CASES: [string, string][] = [
  // pinyin-pro matching a word across word boundaries (生还)
  ["你是学生还是已经工作了？", "nǐ shì xué shēng hái shì yǐ jīng gōng zuò le ？"],
  ["这个人生还是那么难", "zhè ge rén shēng hái shì nà me nán"],
  // 了: le as the particle, liǎo in words
  ["他受不了了", "tā shòu bù liǎo le"],
  ["吃不了了", "chī bù liǎo le"],
  ["了解了", "liǎo jiě le"],
  ["我们都觉得了不起", "wǒ men dōu jué de liǎo bù qǐ"],
  ["一了百了", "yì liǎo bǎi liǎo"],
  ["他走了", "tā zǒu le"],
  ["我明白了", "wǒ míng bai le"],
  ["你吃饭了吗", "nǐ chī fàn le ma"],
  ["看完了这本书", "kàn wán le zhè běn shū"],
  ["为了你", "wèi le nǐ"],
  // 得: de after a verb or adjective, děi after a subject, dé for "get"
  ["他跑得很快", "tā pǎo de hěn kuài"],
  ["你说得对", "nǐ shuō de duì"],
  ["写得不好", "xiě de bù hǎo"],
  ["做得好", "zuò de hǎo"],
  ["听得懂", "tīng de dǒng"],
  ["他长得很高", "tā zhǎng de hěn gāo"],
  ["我得走了", "wǒ děi zǒu le"],
  ["你得去", "nǐ děi qù"],
  ["我们得早点睡", "wǒ men děi zǎo diǎn shuì"],
  ["我得了感冒", "wǒ dé le gǎn mào"],
  ["他获得了冠军", "tā huò dé le guàn jūn"],
  ["他终于得到了", "tā zhōng yú dé dào le"],
  ["该炮台得名于英王乔治二世的女儿", "gāi pào tái dé míng yú yīng wáng qiáo zhì èr shì de nǚ ér"],
  ["他只得放弃", "tā zhǐ dé fàng qì"],
  ["我觉得还行", "wǒ jué de hái xíng"],
  ["你记得吗", "nǐ jì de ma"],
  ["他变得很忙", "tā biàn de hěn máng"],
  // 地: de before the verb it describes, dì as "ground"
  ["他慢慢地走", "tā màn màn de zǒu"],
  ["他高兴地说", "tā gāo xìng de shuō"],
  ["认真地学习", "rèn zhēn de xué xí"],
  ["这块地很大", "zhè kuài dì hěn dà"],
  ["掉在地上", "diào zài dì shàng"],
  ["这个地方很大", "zhè ge dì fāng hěn dà"],
  ["没有其它醒目的地貌结构", "méi yǒu qí tā xǐng mù de dì mào jié gòu"],
  // other polyphones pinyin-pro already reads right, kept as a guard
  ["银行行长", "yín háng háng zhǎng"],
  ["他重新开始", "tā chóng xīn kāi shǐ"],
  ["朝鲜在亚洲", "cháo xiǎn zài yà zhōu"],
];

for (const [name, cut] of Object.entries(SEGMENTERS)) {
  test(`readings (${name})`, () => {
    const wrong = CASES.flatMap(([text, expected]) => {
      const got = readWords(text, cut(text)).flat().join(" ");
      return got === expected ? [] : [`${text}\n    got:      ${got}\n    expected: ${expected}`];
    });
    assert.deepEqual(wrong, []);
  });
}
