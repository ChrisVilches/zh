// Phrases pinyin-pro misreads, with their correct pinyin (syllables separated by spaces).
// Loaded into pinyin-pro's dictionary by readings.ts, so they also steer how it splits a
// sentence into words. Add one when you find a misreading the rules in readings.ts can't
// catch, with a sentence in readings.test.ts that shows it.
export const READING_OVERRIDES: Record<string, string> = {
  长得: "zhǎng de",
  朝鲜: "cháo xiǎn",
  只得: "zhǐ dé",
  明白: "míng bai",
  舍不得: "shě bu de",
  找不着: "zhǎo bu zháo",
  好客: "hào kè",
  好奇: "hào qí",
  还书: "huán shū",
  还钱: "huán qián",
  还给: "huán gěi",
  教书: "jiāo shū",
  请教: "qǐng jiào",
  教我: "jiāo wǒ",
  教你: "jiāo nǐ",
  教他: "jiāo tā",
  教她: "jiāo tā",
  倒车: "dào chē",
  倒水: "dào shuǐ",
  有空: "yǒu kòng",
  和面: "huó miàn",
  盛饭: "chéng fàn",
  理发: "lǐ fà",
  系鞋带: "jì xié dài",
  相片: "xiàng piàn",
  数一数: "shǔ yi shǔ",
};
